import type { Equipamento, Exercicio } from '../types/domain'

/** Busca sem diferenciar maiúsculas nem acentos ("supino" acha "Supino"; "abducao" acha "Abdução"). */
export function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()
}

export interface FiltroCatalogo {
  q?: string
  grupo_muscular_id?: number
  equipamento?: Equipamento
}

/**
 * Filtro do catálogo guardado no aparelho (F7), com o mesmo efeito do GET /exercicios: só os ativos, ordem
 * alfabética, busca por nome e filtros por grupo e equipamento.
 */
export function filtrarCatalogo(exercicios: Exercicio[], filtro: FiltroCatalogo): Exercicio[] {
  const q = normalizar(filtro.q ?? '')
  return exercicios
    .filter((e) => e.ativo !== false)
    .filter((e) => !q || normalizar(e.nome).includes(q))
    .filter((e) => filtro.grupo_muscular_id === undefined || e.grupos_musculares.some((g) => g.id === filtro.grupo_muscular_id))
    .filter((e) => !filtro.equipamento || e.equipamentos.includes(filtro.equipamento))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
}
