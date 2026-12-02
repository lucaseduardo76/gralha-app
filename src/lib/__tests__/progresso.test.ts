import { describe, expect, it } from '@jest/globals'
import { diasDaSemana, EIXOS_RADAR, MUSCULOS_POR_GRUPO, partesDoCorpo, seriesPorEixo, somarSemanas } from '../progresso'
import { colors } from '../theme'

/** Os 12 grupos da seed do catálogo (V3__catalogo_exercicios_gifs.sql). */
const GRUPOS_DO_CATALOGO = ['Abdômen', 'Antebraços', 'Bíceps', 'Costas', 'Glúteos', 'Lombar', 'Ombros', 'Panturrilhas', 'Peito', 'Pernas', 'Trapézio', 'Tríceps']

describe('mapeamentos', () => {
  it('desenha todos os grupos do catálogo', () => {
    expect(Object.keys(MUSCULOS_POR_GRUPO).sort()).toEqual([...GRUPOS_DO_CATALOGO].sort())
  })

  it('põe cada grupo do catálogo em exatamente um eixo do radar', () => {
    const noRadar = EIXOS_RADAR.flatMap((e) => e.grupos)
    expect([...noRadar].sort()).toEqual([...GRUPOS_DO_CATALOGO].sort())
  })
})

describe('partesDoCorpo', () => {
  it('pinta os músculos do grupo com a cor da faixa de recuperação', () => {
    expect(partesDoCorpo([{ nome: 'Pernas', nivel_fadiga: 80 }])).toEqual([
      { slug: 'quadriceps', color: colors.danger },
      { slug: 'hamstring', color: colors.danger },
      { slug: 'adductors', color: colors.danger },
    ])
    expect(partesDoCorpo([{ nome: 'Peito', nivel_fadiga: 0 }])).toEqual([{ slug: 'chest', color: colors.success }])
  })

  it('ignora grupo que não está no desenho', () => {
    expect(partesDoCorpo([{ nome: 'Pescoço', nivel_fadiga: 50 }])).toEqual([])
  })
})

describe('seriesPorEixo', () => {
  it('soma os grupos de cada eixo e zera os eixos sem série', () => {
    expect(
      seriesPorEixo([
        { nome: 'Peito', series: 9 },
        { nome: 'Bíceps', series: 3 },
        { nome: 'Tríceps', series: 4 },
        { nome: 'Lombar', series: 2 },
        { nome: 'Pescoço', series: 5 },
      ]),
    ).toEqual([
      { rotulo: 'Pernas', series: 0 },
      { rotulo: 'Braços', series: 7 },
      { rotulo: 'Peito', series: 9 },
      { rotulo: 'Ombros', series: 0 },
      { rotulo: 'Costas', series: 2 },
      { rotulo: 'Core', series: 0 },
    ])
  })
})

describe('semanas', () => {
  it('anda semanas para trás e para frente, inclusive na virada de ano', () => {
    expect(somarSemanas('2026-11-30', -1)).toBe('2026-11-23')
    expect(somarSemanas('2026-12-28', 1)).toBe('2027-01-04')
    expect(somarSemanas('2026-11-30', 0)).toBe('2026-11-30')
  })

  it('lista os 7 dias a partir da segunda', () => {
    expect(diasDaSemana('2026-12-28')).toEqual(['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03'])
  })
})
