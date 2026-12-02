import { describe, expect, it } from '@jest/globals'
import { filtrarCatalogo, normalizar } from '../catalogo'
import type { Exercicio } from '../../types/domain'

const ex = (nome: string, extra: Partial<Exercicio> = {}): Exercicio =>
  ({ id: nome, nome, ativo: true, grupos_musculares: [], equipamentos: ['peso_corporal'], ...extra }) as Exercicio

const catalogo = [
  ex('Supino reto com barra', { grupos_musculares: [{ id: 1, nome: 'Peito' }], equipamentos: ['barra'] }),
  ex('Abdução de quadril deitado de lado', { grupos_musculares: [{ id: 7, nome: 'Glúteos' }] }),
  ex('Crucifixo reto com halteres', { grupos_musculares: [{ id: 1, nome: 'Peito' }], equipamentos: ['halteres'] }),
  ex('Exercício desativado', { ativo: false }),
]

describe('normalizar', () => {
  it('ignora acentos, maiúsculas e espaços nas pontas', () => {
    expect(normalizar('  Abdução ')).toBe('abducao')
  })
})

describe('filtrarCatalogo', () => {
  it('lista só os ativos, em ordem alfabética', () => {
    expect(filtrarCatalogo(catalogo, {}).map((e) => e.nome)).toEqual(['Abdução de quadril deitado de lado', 'Crucifixo reto com halteres', 'Supino reto com barra'])
  })

  it('busca pelo nome sem diferenciar acentos', () => {
    expect(filtrarCatalogo(catalogo, { q: 'abducao' }).map((e) => e.nome)).toEqual(['Abdução de quadril deitado de lado'])
    expect(filtrarCatalogo(catalogo, { q: 'RETO' })).toHaveLength(2)
  })

  it('filtra por grupo e por equipamento', () => {
    expect(filtrarCatalogo(catalogo, { grupo_muscular_id: 1 }).map((e) => e.nome)).toEqual(['Crucifixo reto com halteres', 'Supino reto com barra'])
    expect(filtrarCatalogo(catalogo, { grupo_muscular_id: 1, equipamento: 'barra' }).map((e) => e.nome)).toEqual(['Supino reto com barra'])
  })
})
