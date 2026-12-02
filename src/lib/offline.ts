import type { QueryKey } from '@tanstack/react-query'

/**
 * Queries guardadas no aparelho para a leitura sem internet (F7). Só o que o usuário precisa para treinar e consultar:
 * Hoje, treinos, perfil, catálogo e fases das lesões. O resto (IA, resultados, recuperação) exige conexão.
 */
export const PREFIXOS_PERSISTIDOS = [
  'hoje',
  'treinos',
  'treino',
  'perfil',
  'perfil-resumo',
  'plano-ia',
  'exercicios',
  'exercicio',
  'grupos-musculares',
  'lesoes-fases',
  'treinos-substitutos',
] as const

/** Quanto tempo o cache salvo vale; depois disso o app só mostra o que buscar de novo. */
export const IDADE_MAXIMA_CACHE_MS = 7 * 24 * 60 * 60 * 1000

/** Chave do cache no AsyncStorage; trocar a versão descarta caches de formatos antigos. */
export const CHAVE_CACHE = 'gralhafit-cache-v1'

export function devePersistir(queryKey: QueryKey): boolean {
  return typeof queryKey[0] === 'string' && (PREFIXOS_PERSISTIDOS as readonly string[]).includes(queryKey[0])
}
