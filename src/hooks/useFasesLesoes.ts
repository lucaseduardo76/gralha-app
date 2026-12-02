import { useQuery } from '@tanstack/react-query'
import { getFasesLesoes } from '../api/usuarios'

/** Regiões com lesão ativa e suas fases. A mesma queryKey serve o Perfil, o fim do treino e o rótulo dos treinos. */
export function useFasesLesoes() {
  return useQuery({ queryKey: ['lesoes-fases'], queryFn: getFasesLesoes })
}
