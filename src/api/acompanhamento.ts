import { api } from '../lib/api'
import type { MetaVolume, MetaVolumeRequest, Progresso, RecuperacaoGrupo, ResumoSemana } from '../types/acompanhamento'

export const getRecuperacao = async () => (await api.get<RecuperacaoGrupo[]>('/usuarios/me/recuperacao')).data

export const getMetasVolume = async () => (await api.get<MetaVolume[]>('/usuarios/me/metas-volume')).data

export const salvarMetasVolume = async (metas: MetaVolumeRequest[]) =>
  (await api.put<MetaVolume[]>('/usuarios/me/metas-volume', metas)).data

/** `de` e `ate` em AAAA-MM-DD; sem eles, o backend usa os últimos 90 dias. */
export const getProgresso = async (de?: string, ate?: string) =>
  (await api.get<Progresso>('/usuarios/me/progresso', { params: { de, ate } })).data

/** `inicio` é a segunda-feira da semana (AAAA-MM-DD); sem ele, o backend usa a semana atual. */
export const getSemana = async (inicio?: string) => (await api.get<ResumoSemana>('/usuarios/me/semana', { params: { inicio } })).data
