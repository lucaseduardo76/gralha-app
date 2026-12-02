import { api } from '../lib/api'
import type { GeracaoIa, PlanoIa, QuestionarioIa, RespostaIa } from '../types/ia'
import type { Treino } from '../types/treinos'

export const getQuestionario = async () => (await api.get<QuestionarioIa>('/ia/questionario')).data

/** 202 → geração assíncrona; 409 traz `geracao_id` da que já está em andamento. */
export const gerarTreinosIa = async (respostas: Record<string, RespostaIa>) =>
  (await api.post<GeracaoIa>('/ia/treinos/geracoes', { respostas })).data

export const getGeracao = async (id: string) => (await api.get<GeracaoIa>(`/ia/geracoes/${id}`)).data

export const getPlanoIa = async (id: string) => (await api.get<PlanoIa>(`/ia/planos/${id}`)).data

/** Treinos do plano da IA, na ordem da semana; funciona também para o plano pendente de revisão. */
export const getTreinosDoPlanoIa = async (id: string) => (await api.get<Treino[]>(`/ia/planos/${id}/treinos`)).data

/** Aceita o plano pendente: vira o ativo da IA e o anterior é desativado. 409 se já foi revisado. */
export const aceitarPlanoIa = async (id: string) => (await api.post<PlanoIa>(`/ia/planos/${id}/aceitar`)).data

/** Descarta o plano pendente (o ativo continua). Descartar uma redefinição gasta a redefinição do plano base. */
export async function descartarPlanoIa(id: string): Promise<void> {
  await api.post(`/ia/planos/${id}/descartar`)
}

export const redefinirPlanoIa = async (planoId: string, pedido: string) =>
  (await api.post<GeracaoIa>(`/ia/planos/${planoId}/redefinicoes`, { pedido })).data

/** "Minhas respostas para a IA": grava no perfil sem gerar. */
export const salvarRespostasIa = async (respostas: Record<string, RespostaIa>) =>
  (await api.put<QuestionarioIa>('/ia/questionario', { respostas })).data
