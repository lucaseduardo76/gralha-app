import { onlineManager } from '@tanstack/react-query'
import { api, toApiError } from '../lib/api'
import { buscarNoCatalogoLocal, exercicioLocal } from '../lib/catalogoLocal'
import type { Equipamento, Exercicio, ExercicioAdminRequest, GrupoMuscular } from '../types/domain'

export interface FiltroExercicios {
  q?: string
  grupo_muscular_id?: number
  equipamento?: Equipamento
}

/**
 * F7: sem conexão (ou numa falha de rede) a consulta vem do catálogo guardado no aparelho. Erros de regra (4xx)
 * continuam sendo erros.
 */
async function comCatalogoLocal<T>(online: () => Promise<T>, local: () => Promise<T>): Promise<T> {
  if (!onlineManager.isOnline()) return local()
  try {
    return await online()
  } catch (e) {
    if (toApiError(e).status) throw e
    return local()
  }
}

export async function listarExercicios(filtro: FiltroExercicios): Promise<Exercicio[]> {
  // Catálogo completo: o filtro de lesão (RD02) é para montar treino, não para consultar o catálogo.
  const params = { ...filtro, q: filtro.q?.trim() || undefined, respeitar_lesoes: false }
  return comCatalogoLocal(
    async () => (await api.get<Exercicio[]>('/exercicios', { params })).data,
    () => buscarNoCatalogoLocal(filtro),
  )
}

export const getExercicio = (id: string) =>
  comCatalogoLocal(
    async () => (await api.get<Exercicio>(`/exercicios/${id}`)).data,
    async () => {
      const e = await exercicioLocal(id)
      if (!e) throw { message: 'Este exercício ainda não está salvo no aparelho. Conecte-se para ver.' }
      return e
    },
  )

export const listarGruposMusculares = async () => (await api.get<GrupoMuscular[]>('/grupos-musculares')).data

// --- Admin (ROLE_ADMIN; usuário comum recebe 403) ---

export const listarExerciciosAdmin = async (filtro: FiltroExercicios & { incluir_inativos?: boolean }) =>
  (await api.get<Exercicio[]>('/admin/exercicios', { params: { ...filtro, q: filtro.q?.trim() || undefined } })).data

export const criarExercicio = async (body: ExercicioAdminRequest) => (await api.post<Exercicio>('/admin/exercicios', body)).data

export const atualizarExercicio = async (id: string, body: ExercicioAdminRequest) => (await api.put<Exercicio>(`/admin/exercicios/${id}`, body)).data

export const definirExercicioAtivo = async (id: string, ativo: boolean) => (await api.patch<Exercicio>(`/admin/exercicios/${id}/ativo`, { ativo })).data

export const excluirExercicio = async (id: string) =>
  (await api.delete<{ excluido: boolean; desativado: boolean; message: string }>(`/admin/exercicios/${id}`)).data
