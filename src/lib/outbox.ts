/**
 * Fila de envio (outbox) da F7: as ações de sessão feitas sem conexão ficam guardadas no aparelho e são enviadas na
 * ordem em que aconteceram quando a conexão volta. O armazenamento (SQLite) fica atrás de RepositorioFila para a
 * lógica ser testada sem banco (ver __tests__/outbox.test.ts).
 */

export type TipoAcao = 'iniciar_sessao' | 'salvar_series' | 'finalizar_sessao' | 'descartar_sessao' | 'dor_sessao' | 'checkins_lesao'

export interface ItemFila {
  id: string
  tipo: TipoAcao
  sessao_id: string
  /** JSON do corpo do request. */
  corpo: string
  /** ISO; define a ordem de envio. */
  criado_em: string
  tentativas: number
  ultimo_erro: string | null
}

/** Resultado de um envio, já classificado (ver classificarErro). */
export type ResultadoEnvio =
  | { tipo: 'ok' }
  /** Sem resposta, timeout, 5xx ou sessão expirada: parar e tentar depois. */
  | { tipo: 'rede' }
  /** 400/404/409 de regra: a message do backend vai para ultimo_erro e as ações da mesma sessão ficam bloqueadas. */
  | { tipo: 'regra'; mensagem: string }
  /** 409 do POST /sessoes: outra sessão (sessao_id) está em andamento no servidor. */
  | { tipo: 'conflito'; sessaoEmAndamento: string }

export interface RepositorioFila {
  /** Todos os itens, em criado_em crescente. */
  listar(): Promise<ItemFila[]>
  inserir(item: ItemFila): Promise<void>
  remover(id: string): Promise<void>
  /** Itens pendentes de um tipo numa sessão (para compactar salvar_series). */
  pendentesDe(sessaoId: string, tipo: TipoAcao): Promise<ItemFila[]>
  /** Registra o erro, soma uma tentativa e move o item para o fim da fila (novo criado_em). */
  marcarErro(id: string, erro: string, agora: string): Promise<void>
  limpar(): Promise<void>
}

/** Prefixo do ultimo_erro de conflito: a tela de Sincronização oferece descartar a sessão do servidor. */
export const PREFIXO_CONFLITO = 'conflito:'

export interface NovaAcao {
  id: string
  tipo: TipoAcao
  sessao_id: string
  corpo: unknown
  criado_em: string
}

/**
 * Enfileira uma ação. salvar_series substitui as anteriores pendentes da mesma sessão (o PUT troca o estado inteiro),
 * mantendo a posição da mais antiga para continuar antes do finalizar.
 */
export async function enfileirar(repo: RepositorioFila, acao: NovaAcao): Promise<void> {
  let criadoEm = acao.criado_em
  if (acao.tipo === 'salvar_series') {
    const anteriores = await repo.pendentesDe(acao.sessao_id, 'salvar_series')
    for (const a of anteriores) {
      if (a.criado_em < criadoEm) criadoEm = a.criado_em
      await repo.remover(a.id)
    }
  }
  await repo.inserir({ id: acao.id, tipo: acao.tipo, sessao_id: acao.sessao_id, corpo: JSON.stringify(acao.corpo), criado_em: criadoEm, tentativas: 0, ultimo_erro: null })
}

export interface ResumoProcessamento {
  enviados: number
  /** Parou por falta de conexão: ainda há itens para tentar depois. */
  parouPorRede: boolean
}

/**
 * Envia a fila na ordem, um item por vez:
 * - ok: remove o item;
 * - rede: para tudo e devolve (tenta de novo no próximo gatilho);
 * - regra: marca o erro, move o item para o fim e pula as outras ações da mesma sessão;
 * - conflito: se a sessão em andamento no servidor tem ações na fila, deixa a ordem resolver (elas são enviadas
 *   antes); se não tem, marca o conflito para o usuário decidir na tela de Sincronização.
 */
export async function processarFila(repo: RepositorioFila, enviar: (item: ItemFila) => Promise<ResultadoEnvio>, agora: () => string): Promise<ResumoProcessamento> {
  const itens = await repo.listar()
  const bloqueadas = new Set<string>()
  let enviados = 0
  for (const item of itens) {
    if (bloqueadas.has(item.sessao_id)) continue
    const r = await enviar(item)
    if (r.tipo === 'ok') {
      await repo.remover(item.id)
      enviados++
      continue
    }
    if (r.tipo === 'rede') return { enviados, parouPorRede: true }
    bloqueadas.add(item.sessao_id)
    if (r.tipo === 'regra') {
      await repo.marcarErro(item.id, r.mensagem, agora())
    } else {
      const outraNaFila = itens.some((i) => i.sessao_id === r.sessaoEmAndamento && !bloqueadas.has(i.sessao_id))
      await repo.marcarErro(item.id, outraNaFila ? 'Aguardando o envio de outro treino.' : `${PREFIXO_CONFLITO}${r.sessaoEmAndamento}`, agora())
    }
  }
  return { enviados, parouPorRede: false }
}

/** Classifica o erro de um envio pela resposta do backend (ApiError de lib/api: status, message, data). */
export function classificarErro(tipo: TipoAcao, erro: { status?: number; message: string; data?: Record<string, unknown> }): ResultadoEnvio {
  const status = erro.status
  if (!status || status >= 500 || status === 401) return { tipo: 'rede' }
  const outra = erro.data?.sessao_id
  if (tipo === 'iniciar_sessao' && status === 409 && typeof outra === 'string') return { tipo: 'conflito', sessaoEmAndamento: outra }
  return { tipo: 'regra', mensagem: erro.message }
}
