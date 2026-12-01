import { describe, expect, it } from '@jest/globals'
import { devePersistir } from '../offline'

describe('devePersistir', () => {
  it('guarda o que é preciso para treinar e consultar sem internet', () => {
    expect(devePersistir(['hoje'])).toBe(true)
    expect(devePersistir(['treinos', 'manual'])).toBe(true)
    expect(devePersistir(['treino', 'abc'])).toBe(true)
    expect(devePersistir(['exercicios', 'supino', undefined, undefined, false])).toBe(true)
    expect(devePersistir(['lesoes-fases'])).toBe(true)
  })

  it('não guarda o que depende do servidor na hora', () => {
    expect(devePersistir(['ia-geracao', 'x'])).toBe(false)
    expect(devePersistir(['resumo-sessao', 'x'])).toBe(false)
    expect(devePersistir(['recuperacao'])).toBe(false)
    expect(devePersistir(['semana', '2026-11-30'])).toBe(false)
  })

  it('não confunde prefixos parecidos', () => {
    expect(devePersistir(['treinos-extra'])).toBe(false)
    expect(devePersistir([42])).toBe(false)
  })
})
