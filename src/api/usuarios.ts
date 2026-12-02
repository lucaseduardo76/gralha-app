import { api } from '../lib/api'
import type { AppVersion, FaseRegiao, Hoje, Perfil, PerfilRequest, RegiaoCorpo, ResumoUsuario } from '../types/domain'

export const getPerfil = async () => (await api.get<Perfil>('/usuarios/me')).data

export const atualizarPerfil = async (body: PerfilRequest) => (await api.put<Perfil>('/usuarios/me', body)).data

export const getHoje = async () => (await api.get<Hoje>('/usuarios/me/hoje')).data

export async function excluirConta(): Promise<void> {
  await api.delete('/usuarios/me')
}

export const getResumo = async () => (await api.get<ResumoUsuario>('/usuarios/me/resumo')).data

/** Fase de cada região com lesão ativa; vazia sem lesão ativa. */
export const getFasesLesoes = async () => (await api.get<FaseRegiao[]>('/usuarios/me/lesoes/fases')).data

/** "Fui liberado por médico ou fisioterapeuta": passa a região para liberado, de qualquer fase. */
export const liberarRegiao = async (regiao: RegiaoCorpo) => (await api.post<FaseRegiao>(`/usuarios/me/lesoes/${regiao}/liberar`)).data

/** "A dor diminuiu": tira a região de pausada e volta para fortalecimento. 409 se não estiver pausada. */
export const retomarRegiao = async (regiao: RegiaoCorpo) => (await api.post<FaseRegiao>(`/usuarios/me/lesoes/${regiao}/retomar`)).data

export const getAppVersion = async () => (await api.get<AppVersion>('/app/version')).data
