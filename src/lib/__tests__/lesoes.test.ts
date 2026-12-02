import { describe, expect, it } from '@jest/globals'
import { alertaProfissional, avisoRegiaoLesionada, ehFortalecimento, EXPLICACAO_FASE, faseMaisNovaQuePlano, FASE_LABEL, mensagemMudancaFase, regioesLesionadasUsadas } from '../lesoes'
import type { RegiaoCorpo } from '../../types/domain'

describe('textos das fases', () => {
  it('tem rótulo e explicação para as quatro fases', () => {
    expect(Object.keys(FASE_LABEL).sort()).toEqual(['fortalecimento', 'liberado', 'pausada', 'reintroducao'])
    expect(Object.keys(EXPLICACAO_FASE).sort()).toEqual(Object.keys(FASE_LABEL).sort())
  })

  it('não usa o vocabulário proibido (regra 1.1)', () => {
    const textos = [...Object.values(EXPLICACAO_FASE), alertaProfissional('joelhos')].join(' ').toLowerCase()
    for (const proibida of ['tratamento', 'reabilitação', 'fisioterapia', 'treinador virtual', 'prescrição médica']) {
      expect(textos).not.toContain(proibida)
    }
  })
})

describe('mensagemMudancaFase', () => {
  it('avisa o avanço e o recuo', () => {
    expect(mensagemMudancaFase('joelhos', 'fortalecimento', 'reintroducao')).toBe('Joelhos: você avançou para a fase de reintrodução.')
    expect(mensagemMudancaFase('joelhos', 'reintroducao', 'liberado')).toBe('Joelhos: região liberada para o treino normal.')
    expect(mensagemMudancaFase('joelhos', 'liberado', 'reintroducao')).toBe('Joelhos: voltamos para a fase de reintrodução para ir com calma.')
    expect(mensagemMudancaFase('coluna', 'reintroducao', 'fortalecimento')).toBe('Coluna: voltamos para a fase de fortalecimento para ir com calma.')
  })

  it('não diz nada sem mudança nem ao pausar (o alerta de profissional cobre)', () => {
    expect(mensagemMudancaFase('joelhos', 'fortalecimento', 'fortalecimento')).toBeNull()
    expect(mensagemMudancaFase('joelhos', 'reintroducao', 'pausada')).toBeNull()
  })
})

describe('ehFortalecimento', () => {
  const ativas: ReadonlySet<RegiaoCorpo> = new Set(['joelhos'])

  it('marca quando fortalece uma região ativa', () => {
    expect(ehFortalecimento([{ regiao_corpo: 'joelhos', papel: 'fortalece' }], ativas)).toBe(true)
  })

  it('ignora outros papéis, outras regiões e a lista ausente', () => {
    expect(ehFortalecimento([{ regiao_corpo: 'joelhos', papel: 'variacao_segura' }], ativas)).toBe(false)
    expect(ehFortalecimento([{ regiao_corpo: 'ombros', papel: 'fortalece' }], ativas)).toBe(false)
    expect(ehFortalecimento(undefined, ativas)).toBe(false)
  })
})

describe('faseMaisNovaQuePlano', () => {
  it('compara a mudança de fase com a criação do plano', () => {
    expect(faseMaisNovaQuePlano('2026-12-02T10:00:00Z', '2026-12-01T10:00:00Z')).toBe(true)
    expect(faseMaisNovaQuePlano('2026-11-30T10:00:00Z', '2026-12-01T10:00:00Z')).toBe(false)
    expect(faseMaisNovaQuePlano('2026-12-02T10:00:00Z', null)).toBe(false)
  })
})

describe('aviso de região lesionada na troca', () => {
  const ativas: ReadonlySet<RegiaoCorpo> = new Set(['joelhos', 'quadris'])

  it('lista as regiões ativas que o exercício usa, com qualquer papel', () => {
    expect(
      regioesLesionadasUsadas(
        [
          { regiao_corpo: 'quadris', papel: 'fortalece' },
          { regiao_corpo: 'joelhos', papel: 'variacao_segura' },
          { regiao_corpo: 'ombros', papel: 'agrava' },
        ],
        ativas,
      ),
    ).toEqual(['joelhos', 'quadris'])
    expect(regioesLesionadasUsadas([{ regiao_corpo: 'ombros', papel: 'fortalece' }], ativas)).toEqual([])
    expect(regioesLesionadasUsadas(undefined, ativas)).toEqual([])
  })

  it('monta a frase no singular e no plural', () => {
    expect(avisoRegiaoLesionada(['joelhos'])).toBe('Este exercício usa joelhos, que está com lesão ativa.')
    expect(avisoRegiaoLesionada(['joelhos', 'quadris'])).toBe('Este exercício usa joelhos e quadris, que estão com lesão ativa.')
  })
})
