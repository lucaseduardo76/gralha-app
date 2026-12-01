import { api } from '../lib/api'
import type { Exercicio, RegiaoCorpo, ResultadoCheckin } from '../types/domain'
import type { HojeTreinos, Periodo, ResultadosTreino, ResumoSessao, SerieRequest, Sessao, SubstituicaoSessaoRequest } from '../types/sessoes'

export const getHojeTreinos = async () => (await api.get<HojeTreinos>('/hoje')).data

/** Idempotente pelo id (gerado no app). 409 → `{ message, sessao_id }` da sessão em andamento. */
export const iniciarSessao = async (id: string, treinoId: string) =>
  (await api.post<Sessao>('/sessoes', { id, treino_id: treinoId })).data

/** 200 com a sessão ou 204 (null) quando não há. */
export async function getSessaoEmAndamento(): Promise<Sessao | null> {
  const r = await api.get<Sessao | ''>('/sessoes/em-andamento')
  return r.status === 204 || !r.data ? null : r.data
}

export const getSessao = async (id: string) => (await api.get<Sessao>(`/sessoes/${id}`)).data

export const salvarSeries = async (id: string, series: SerieRequest[]) =>
  (await api.put<Sessao>(`/sessoes/${id}/series`, { series })).data

/** Substitutos de um exercício da sessão em andamento, pelo planejado da sessão (já com as trocas anteriores). */
export const getSubstitutosNaSessao = async (id: string, exercicioId: string) =>
  (await api.get<Exercicio[]>(`/sessoes/${id}/substitutos`, { params: { exercicio_id: exercicioId } })).data

/** Troca um exercício só nesta sessão, ou também no treino com `aplicar_no_treino`. Apaga as séries do original. */
export const substituirNaSessao = async (id: string, body: SubstituicaoSessaoRequest) =>
  (await api.post<Sessao>(`/sessoes/${id}/substituicoes`, body)).data

/** Dor por região com lesão ativa depois do treino finalizado (F5). Repetir na mesma sessão substitui. */
export const enviarCheckinsLesao = async (id: string, checkins: { regiao_corpo: RegiaoCorpo; nivel_dor: number }[]) =>
  (await api.post<ResultadoCheckin[]>(`/sessoes/${id}/checkins-lesao`, { checkins })).data

export const finalizarSessao = async (id: string) => (await api.post<ResumoSessao>(`/sessoes/${id}/finalizar`)).data

export async function descartarSessao(id: string): Promise<void> {
  await api.post(`/sessoes/${id}/descartar`)
}

export const getResultados = async (treinoId: string, periodo: Periodo) =>
  (await api.get<ResultadosTreino>(`/treinos/${treinoId}/resultados`, { params: { periodo } })).data
