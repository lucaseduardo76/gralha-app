import { describe, expect, it } from '@jest/globals'
import { classificarErro, enfileirar, processarFila, PREFIXO_CONFLITO, sessoesPertoDoPrazo, type ItemFila, type RepositorioFila, type ResultadoEnvio, type TipoAcao } from '../outbox'

/** SQLite "mockado": mesma interface do repositório real, em memória. */
function repoEmMemoria(): RepositorioFila & { itens: ItemFila[] } {
  const r = {
    itens: [] as ItemFila[],
    async listar() {
      return [...r.itens].sort((a, b) => a.criado_em.localeCompare(b.criado_em))
    },
    async inserir(item: ItemFila) {
      r.itens.push(item)
    },
    async remover(id: string) {
      r.itens = r.itens.filter((i) => i.id !== id)
    },
    async pendentesDe(sessaoId: string, tipo: TipoAcao) {
      return r.itens.filter((i) => i.sessao_id === sessaoId && i.tipo === tipo)
    },
    async marcarErro(id: string, erro: string, agora: string) {
      r.itens = r.itens.map((i) => (i.id === id ? { ...i, ultimo_erro: erro, tentativas: i.tentativas + 1, criado_em: agora } : i))
    },
    async limpar() {
      r.itens = []
    },
  }
  return r
}

let relogio = 0
const instante = () => `2026-12-01T10:${String(relogio++).padStart(2, '0')}:00Z`

async function acao(repo: RepositorioFila, id: string, tipo: TipoAcao, sessao: string, corpo: unknown = {}) {
  await enfileirar(repo, { id, tipo, sessao_id: sessao, perfil_id: 'u1', corpo, criado_em: instante() })
}

const enviadosPor = (respostas: Record<string, ResultadoEnvio> = {}) => {
  const enviados: string[] = []
  const enviar = async (item: ItemFila) => {
    enviados.push(item.id)
    return respostas[item.id] ?? { tipo: 'ok' as const }
  }
  return { enviados, enviar }
}

describe('enfileirar', () => {
  it('guarda o corpo em JSON e começa sem tentativas', async () => {
    const repo = repoEmMemoria()
    await acao(repo, 'a', 'iniciar_sessao', 's1', { treino_id: 't1' })
    expect(repo.itens[0]).toMatchObject({ tipo: 'iniciar_sessao', sessao_id: 's1', corpo: '{"treino_id":"t1"}', tentativas: 0, ultimo_erro: null })
  })

  it('séries depois de uma troca vão para o fim (já usam o exercício novo)', async () => {
    const repo = repoEmMemoria()
    await acao(repo, 'ini', 'iniciar_sessao', 's1')
    await acao(repo, 'series1', 'salvar_series', 's1', { series: ['A'] })
    await acao(repo, 'troca', 'substituir_exercicio', 's1', { exercicio_original_id: 'A', exercicio_id: 'X' })
    await acao(repo, 'series2', 'salvar_series', 's1', { series: ['X'] })
    expect((await repo.listar()).map((i) => i.id)).toEqual(['ini', 'troca', 'series2'])
  })

  it('compacta salvar_series da mesma sessão, mantendo a posição antes do finalizar', async () => {
    const repo = repoEmMemoria()
    await acao(repo, 'ini', 'iniciar_sessao', 's1')
    await acao(repo, 'series1', 'salvar_series', 's1', { series: [1] })
    await acao(repo, 'series2', 'salvar_series', 's1', { series: [1, 2] })
    await acao(repo, 'outra', 'salvar_series', 's2', { series: [9] })
    await acao(repo, 'series3', 'salvar_series', 's1', { series: [1, 2, 3] })
    await acao(repo, 'fim', 'finalizar_sessao', 's1')

    const fila = await repo.listar()
    expect(fila.map((i) => i.id)).toEqual(['ini', 'series3', 'outra', 'fim'])
    expect(fila[1].corpo).toBe('{"series":[1,2,3]}')
  })
})

describe('processarFila', () => {
  it('envia na ordem em que as ações aconteceram e esvazia a fila', async () => {
    const repo = repoEmMemoria()
    await acao(repo, 'ini', 'iniciar_sessao', 's1')
    await acao(repo, 'series', 'salvar_series', 's1')
    await acao(repo, 'fim', 'finalizar_sessao', 's1')
    await acao(repo, 'dor', 'dor_sessao', 's1')
    const { enviados, enviar } = enviadosPor()

    expect(await processarFila(repo, enviar, instante, 'u1')).toEqual({ enviados: 4, parouPorRede: false })
    expect(enviados).toEqual(['ini', 'series', 'fim', 'dor'])
    expect(repo.itens).toEqual([])
  })

  it('para no primeiro erro de rede e mantém o resto para depois', async () => {
    const repo = repoEmMemoria()
    await acao(repo, 'ini', 'iniciar_sessao', 's1')
    await acao(repo, 'series', 'salvar_series', 's1')
    await acao(repo, 'outra', 'iniciar_sessao', 's2')
    const { enviados, enviar } = enviadosPor({ series: { tipo: 'rede' } })

    expect(await processarFila(repo, enviar, instante, 'u1')).toEqual({ enviados: 1, parouPorRede: true })
    expect(enviados).toEqual(['ini', 'series'])
    expect((await repo.listar()).map((i) => i.id)).toEqual(['series', 'outra'])
    expect(repo.itens.every((i) => i.tentativas === 0)).toBe(true)
  })

  it('erro de regra bloqueia só a sessão dele e vai para o fim com a mensagem', async () => {
    const repo = repoEmMemoria()
    await acao(repo, 'ini1', 'iniciar_sessao', 's1')
    await acao(repo, 'fim1', 'finalizar_sessao', 's1')
    await acao(repo, 'ini2', 'iniciar_sessao', 's2')
    const { enviados, enviar } = enviadosPor({ ini1: { tipo: 'regra', mensagem: 'A data de início não pode ter mais de 7 dias.' } })

    expect(await processarFila(repo, enviar, instante, 'u1')).toEqual({ enviados: 1, parouPorRede: false })
    expect(enviados).toEqual(['ini1', 'ini2'])
    const fila = await repo.listar()
    expect(fila.map((i) => i.id)).toEqual(['fim1', 'ini1'])
    expect(fila[1]).toMatchObject({ ultimo_erro: 'A data de início não pode ter mais de 7 dias.', tentativas: 1 })
  })

  it('conflito com outra sessão da fila espera a vez dela', async () => {
    const repo = repoEmMemoria()
    await acao(repo, 'iniNova', 'iniciar_sessao', 'nova')
    await acao(repo, 'fimVelha', 'finalizar_sessao', 'velha')
    const { enviar } = enviadosPor({ iniNova: { tipo: 'conflito', sessaoEmAndamento: 'velha' } })

    await processarFila(repo, enviar, instante, 'u1')
    expect(repo.itens.find((i) => i.id === 'iniNova')?.ultimo_erro).toBe('Aguardando o envio de outro treino.')
    expect(repo.itens.find((i) => i.id === 'fimVelha')).toBeUndefined()
  })

  it('conflito com sessão que não está no aparelho fica para o usuário decidir', async () => {
    const repo = repoEmMemoria()
    await acao(repo, 'ini', 'iniciar_sessao', 'nova')
    const { enviar } = enviadosPor({ ini: { tipo: 'conflito', sessaoEmAndamento: 'do-servidor' } })

    await processarFila(repo, enviar, instante, 'u1')
    expect(repo.itens[0].ultimo_erro).toBe(`${PREFIXO_CONFLITO}do-servidor`)
  })
})

describe('conta e prazo', () => {
  it('só envia os registros da conta logada', async () => {
    const repo = repoEmMemoria()
    await acao(repo, 'meu', 'iniciar_sessao', 's1')
    await enfileirar(repo, { id: 'outro', tipo: 'iniciar_sessao', sessao_id: 's2', perfil_id: 'u2', corpo: {}, criado_em: instante() })
    const { enviados, enviar } = enviadosPor()
    await processarFila(repo, enviar, instante, 'u1')
    expect(enviados).toEqual(['meu'])
    expect(repo.itens.map((i) => i.id)).toEqual(['outro'])
  })

  it('avisa as sessões a 2 dias ou menos do limite de 7 dias', () => {
    const item = (sessao: string, criado: string) => ({ id: sessao + criado, tipo: 'iniciar_sessao' as const, sessao_id: sessao, perfil_id: 'u1', corpo: '{}', criado_em: criado, tentativas: 0, ultimo_erro: null })
    const agora = new Date('2026-12-10T12:00:00Z')
    const perto = sessoesPertoDoPrazo([item('velha', '2026-12-05T10:00:00Z'), item('velha', '2026-12-06T10:00:00Z'), item('nova', '2026-12-09T10:00:00Z')], agora)
    expect(perto).toEqual([{ sessao_id: 'velha', limite: new Date('2026-12-12T10:00:00Z') }])
  })
})

describe('classificarErro', () => {
  it('trata falta de resposta, 5xx e 401 como rede', () => {
    expect(classificarErro('salvar_series', { message: 'x' })).toEqual({ tipo: 'rede' })
    expect(classificarErro('salvar_series', { status: 503, message: 'x' })).toEqual({ tipo: 'rede' })
    expect(classificarErro('salvar_series', { status: 401, message: 'x' })).toEqual({ tipo: 'rede' })
  })

  it('reconhece o conflito de sessão em andamento só no iniciar', () => {
    expect(classificarErro('iniciar_sessao', { status: 409, message: 'x', data: { sessao_id: 'velha' } })).toEqual({ tipo: 'conflito', sessaoEmAndamento: 'velha' })
    expect(classificarErro('dor_sessao', { status: 409, message: 'Dor já informada.', data: { sessao_id: 'velha' } })).toEqual({ tipo: 'regra', mensagem: 'Dor já informada.' })
  })

  it('demais 4xx são erro de regra com a mensagem do backend', () => {
    expect(classificarErro('finalizar_sessao', { status: 400, message: 'Conclua ao menos uma série.' })).toEqual({ tipo: 'regra', mensagem: 'Conclua ao menos uma série.' })
    expect(classificarErro('salvar_series', { status: 404, message: 'Sessão não encontrada.' })).toEqual({ tipo: 'regra', mensagem: 'Sessão não encontrada.' })
  })
})
