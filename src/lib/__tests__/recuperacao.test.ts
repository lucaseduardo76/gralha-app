import { describe, expect, it } from '@jest/globals'
import { estadoRecuperacao, FADIGA_CANSADO, FADIGA_RECUPERADO, ordenarPorFadiga, previsaoFutura } from '../recuperacao'
import { colors } from '../theme'

describe('estadoRecuperacao', () => {
  it('usa as faixas < 30, 30 a 69 e ≥ 70', () => {
    expect(FADIGA_RECUPERADO).toBe(30)
    expect(FADIGA_CANSADO).toBe(70)
    expect(estadoRecuperacao(0)).toEqual({ rotulo: 'Recuperado', cor: colors.success })
    expect(estadoRecuperacao(29)).toEqual({ rotulo: 'Recuperado', cor: colors.success })
    expect(estadoRecuperacao(30)).toEqual({ rotulo: 'Em recuperação', cor: colors.warning })
    expect(estadoRecuperacao(69)).toEqual({ rotulo: 'Em recuperação', cor: colors.warning })
    expect(estadoRecuperacao(70)).toEqual({ rotulo: 'Cansado', cor: colors.danger })
    expect(estadoRecuperacao(100)).toEqual({ rotulo: 'Cansado', cor: colors.danger })
  })
})

describe('ordenarPorFadiga', () => {
  it('ordena do mais cansado para o mais recuperado e desempata pelo nome', () => {
    const grupos = [
      { nome: 'Peito', nivel_fadiga: 10 },
      { nome: 'Costas', nivel_fadiga: 80 },
      { nome: 'Bíceps', nivel_fadiga: 10 },
    ]
    expect(ordenarPorFadiga(grupos).map((g) => g.nome)).toEqual(['Costas', 'Bíceps', 'Peito'])
  })

  it('não altera a lista recebida', () => {
    const grupos = [
      { nome: 'A', nivel_fadiga: 1 },
      { nome: 'B', nivel_fadiga: 2 },
    ]
    ordenarPorFadiga(grupos)
    expect(grupos.map((g) => g.nome)).toEqual(['A', 'B'])
  })
})

describe('previsaoFutura', () => {
  const agora = new Date('2026-11-30T12:00:00-03:00')

  it('devolve a data quando ela ainda não passou', () => {
    expect(previsaoFutura('2026-12-01T09:00:00-03:00', agora)).toEqual(new Date('2026-12-01T09:00:00-03:00'))
  })

  it('ignora previsão no passado, no instante atual ou ausente', () => {
    expect(previsaoFutura('2026-11-29T09:00:00-03:00', agora)).toBeNull()
    expect(previsaoFutura('2026-11-30T12:00:00-03:00', agora)).toBeNull()
    expect(previsaoFutura(null, agora)).toBeNull()
  })
})
