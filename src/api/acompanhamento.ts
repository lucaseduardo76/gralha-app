import { api } from '../lib/api'
import type { MetaVolume, MetaVolumeRequest, Progresso, RecuperacaoGrupo } from '../types/acompanhamento'

export const getRecuperacao = async () => (await api.get<RecuperacaoGrupo[]>('/usuarios/me/recuperacao')).data

export const getMetasVolume = async () => (await api.get<MetaVolume[]>('/usuarios/me/metas-volume')).data

export const salvarMetasVolume = async (metas: MetaVolumeRequest[]) =>
  (await api.put<MetaVolume[]>('/usuarios/me/metas-volume', metas)).data

/** `de` e `ate` em AAAA-MM-DD; sem eles, o backend usa os últimos 90 dias. */
export const getProgresso = async (de?: string, ate?: string) =>
  (await api.get<Progresso>('/usuarios/me/progresso', { params: { de, ate } })).data
