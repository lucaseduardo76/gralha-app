import { api } from '../lib/api'
import type { Exercicio, OrigemPlano, Prescricao } from '../types/domain'
import type { Treino, TreinoRequest, TreinoResumo } from '../types/treinos'

export const listarTreinos = async (origem?: OrigemPlano) =>
  (await api.get<TreinoResumo[]>('/treinos', { params: { origem } })).data

export const getTreino = async (id: string) => (await api.get<Treino>(`/treinos/${id}`)).data

export const criarTreino = async (body: TreinoRequest) => (await api.post<Treino>('/treinos', body)).data

export const atualizarTreino = async (id: string, body: TreinoRequest) => (await api.put<Treino>(`/treinos/${id}`, body)).data

export async function excluirTreino(id: string): Promise<void> {
  await api.delete(`/treinos/${id}`)
}

/** Substitutos de um item do treino: mesma modalidade, só grupos que o dia já treina, sem os que já estão nele. */
export const getSubstitutosDaPrescricao = async (prescricaoId: string) =>
  (await api.get<Exercicio[]>(`/prescricoes/${prescricaoId}/substitutos`)).data

/**
 * F7: substitutos pré-calculados de todos os itens dos treinos ativos, por prescrição (cada lista começa pelo
 * exercício planejado do item). Guardado no aparelho para trocar exercício sem conexão.
 */
export const getSubstitutosDosTreinos = async () => (await api.get<Record<string, string[]>>('/treinos/substitutos')).data

/** Troca o exercício de um item do treino (`TreinoItem.id`) por um substituto; vale para manual e IA. */
export const substituirPrescricao = async (prescricaoId: string, exercicioId: string) =>
  (await api.patch<Prescricao>(`/prescricoes/${prescricaoId}/substituir`, { exercicio_id: exercicioId })).data

/** Duplica um manual ou copia um da IA para "Meus treinos". */
export const copiarTreino = async (id: string) => (await api.post<Treino>(`/treinos/${id}/copiar`)).data
