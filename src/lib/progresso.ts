import type { ExtendedBodyPart, Slug } from 'react-native-body-highlighter'
import { dataIsoLocal } from './format'
import { estadoRecuperacao } from './recuperacao'

/**
 * Músculos do desenho (react-native-body-highlighter) que cada grupo do catálogo pinta. O mapeamento é pelo nome do
 * grupo, que é fixo na seed do catálogo (os ids são de sequência e mudam entre bancos). "Pernas" cobre a coxa toda.
 */
export const MUSCULOS_POR_GRUPO: Record<string, Slug[]> = {
  Peito: ['chest'],
  Costas: ['upper-back'],
  Lombar: ['lower-back'],
  Trapézio: ['trapezius'],
  Ombros: ['deltoids'],
  Bíceps: ['biceps'],
  Tríceps: ['triceps'],
  Antebraços: ['forearm'],
  Abdômen: ['abs', 'obliques'],
  Glúteos: ['gluteal'],
  Pernas: ['quadriceps', 'hamstring', 'adductors'],
  Panturrilhas: ['calves', 'tibialis'],
}

/** Cada grupo do catálogo vira uma parte pintada com a cor da sua faixa de recuperação. */
export function partesDoCorpo(grupos: { nome: string; nivel_fadiga: number }[]): ExtendedBodyPart[] {
  return grupos.flatMap((g) => {
    const cor = estadoRecuperacao(g.nivel_fadiga).cor
    return (MUSCULOS_POR_GRUPO[g.nome] ?? []).map((slug) => ({ slug, color: cor }))
  })
}

/** Eixos do radar de distribuição muscular, na ordem em que são desenhados (sentido horário a partir do topo). */
export const EIXOS_RADAR = [
  { rotulo: 'Pernas', grupos: ['Pernas', 'Glúteos', 'Panturrilhas'] },
  { rotulo: 'Braços', grupos: ['Bíceps', 'Tríceps', 'Antebraços'] },
  { rotulo: 'Peito', grupos: ['Peito'] },
  { rotulo: 'Ombros', grupos: ['Ombros', 'Trapézio'] },
  { rotulo: 'Costas', grupos: ['Costas', 'Lombar'] },
  { rotulo: 'Core', grupos: ['Abdômen'] },
] as const

export interface ValorEixo {
  rotulo: string
  series: number
}

/** Soma as séries da semana de cada grupo no seu eixo; grupos fora da tabela são ignorados. */
export function seriesPorEixo(seriesPorGrupo: { nome: string; series: number }[]): ValorEixo[] {
  return EIXOS_RADAR.map((eixo) => ({
    rotulo: eixo.rotulo,
    series: seriesPorGrupo.filter((g) => (eixo.grupos as readonly string[]).includes(g.nome)).reduce((soma, g) => soma + g.series, 0),
  }))
}

/** Segunda-feira (AAAA-MM-DD) somada de `semanas` semanas, sem passar por UTC. */
export function somarSemanas(segunda: string, semanas: number): string {
  const [ano, mes, dia] = segunda.split('-').map(Number)
  return dataIsoLocal(new Date(ano, mes - 1, dia + semanas * 7))
}

/** Os 7 dias (AAAA-MM-DD) da semana que começa em `segunda`. */
export function diasDaSemana(segunda: string): string[] {
  const [ano, mes, dia] = segunda.split('-').map(Number)
  return Array.from({ length: 7 }, (_, i) => dataIsoLocal(new Date(ano, mes - 1, dia + i)))
}
