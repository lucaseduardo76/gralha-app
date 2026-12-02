import { describe, expect, it } from '@jest/globals'
import { listaDeMotivos, reducaoVolume } from '../volume'

describe('reducaoVolume', () => {
  it('converte o fator em percentual arredondado', () => {
    expect(reducaoVolume(0.85)).toBe(15)
    expect(reducaoVolume(0.7)).toBe(30)
  })

  it('não mostra nada sem fator ou sem redução', () => {
    expect(reducaoVolume(null)).toBeNull()
    expect(reducaoVolume(1)).toBeNull()
  })
})

describe('listaDeMotivos', () => {
  it('junta com vírgulas e "e" no último, em minúsculas', () => {
    expect(listaDeMotivos(['Sono médio', 'Estresse alto', 'Proteína abaixo da meta'])).toBe('sono médio, estresse alto e proteína abaixo da meta')
    expect(listaDeMotivos(['Sono ruim', 'Estresse alto'])).toBe('sono ruim e estresse alto')
  })

  it('trata um motivo só e a lista vazia', () => {
    expect(listaDeMotivos(['Idade a partir de 45 anos'])).toBe('idade a partir de 45 anos')
    expect(listaDeMotivos([])).toBe('')
  })
})
