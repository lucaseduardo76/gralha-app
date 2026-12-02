/** GET /usuarios/me/recuperacao (um item por grupo muscular do catálogo). */
export interface RecuperacaoGrupo {
  profile_id: string
  muscle_group_id: number
  nome: string
  /** 0 = recuperado, 100 = esgotado (já com o decaimento aplicado na hora da consulta). */
  nivel_fadiga: number
  ultimo_estimulo: string | null
  /** Quando a fadiga zera; null se o grupo nunca foi treinado. Pode estar no passado. */
  recuperado_em_estimado: string | null
}

/** GET e PUT /usuarios/me/metas-volume */
export interface MetaVolume {
  profile_id: string
  muscle_group_id: number
  nome: string
  meta_series_semana: number
}

/** PUT /usuarios/me/metas-volume recebe a lista inteira (substitui as metas anteriores). */
export interface MetaVolumeRequest {
  muscle_group_id: number
  meta_series_semana: number
}

/** Item de `volume_semanal` em GET /usuarios/me/progresso. */
export interface VolumeSemanal {
  /** Segunda-feira da semana (AAAA-MM-DD). */
  semana_inicio: string
  muscle_group_id: number
  nome: string
  series: number
  meta_series_semana: number
}

/** GET /usuarios/me/progresso (só a parte usada pelo app). */
export interface Progresso {
  de: string
  ate: string
  volume_semanal: VolumeSemanal[]
}

/** Um dia da semana em GET /usuarios/me/semana (dias sem treino vêm zerados). */
export interface DiaDaSemana {
  data: string
  sessoes: number
  duracao_min: number
  volume_kg: number
  repeticoes: number
  series: number
}

/** GET /usuarios/me/semana?inicio=AAAA-MM-DD (segunda-feira; sem ele, a semana atual). */
export interface ResumoSemana {
  inicio: string
  fim: string
  total_sessoes: number
  sequencia_semanas: number
  /** Sempre 7 itens, de segunda a domingo. */
  dias: DiaDaSemana[]
  /** Só os grupos com série concluída na semana. */
  series_por_grupo: { muscle_group_id: number; nome: string; series: number }[]
}
