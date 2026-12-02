import type { ItemSnapshot, ResumoSessao, Serie, Sessao, UltimoResultado } from '../types/sessoes'
import type { Treino } from '../types/treinos'

/**
 * Sessão montada no aparelho, sem o servidor (F7): o mesmo formato do GET /sessoes/{id}, a partir do treino em cache.
 * O id é o mesmo que vai no POST /sessoes da fila, então o servidor cria a mesma sessão quando a conexão voltar.
 */
export function sessaoLocal(id: string, treino: Treino, iniciadaEm: string, ultimos: Record<string, UltimoResultado> = {}): Sessao {
  const itens: ItemSnapshot[] = treino.itens.map((i) => ({
    prescricao_id: i.id,
    exercicio_id: i.exercicio.id,
    nome: i.exercicio.nome,
    metrica: i.exercicio.metrica,
    ordem: i.ordem,
    series_alvo: i.series_alvo,
    repeticoes_alvo: i.repeticoes_alvo,
    carga_alvo_kg: i.carga_alvo_kg,
    descanso_alvo_seg: i.descanso_alvo_seg,
    distancia_alvo_km: i.distancia_alvo_km,
    duracao_alvo_seg: i.duracao_alvo_seg,
    thumbnail_url: i.exercicio.thumbnail_url_female ?? i.exercicio.thumbnail_url_male,
  }))
  const ultimo_resultado = Object.fromEntries(itens.filter((i) => ultimos[i.exercicio_id]).map((i) => [i.exercicio_id, ultimos[i.exercicio_id]]))
  return {
    id,
    treino_id: treino.id,
    nome_treino: treino.nome,
    origem: treino.origem,
    status: 'EM_ANDAMENTO',
    iniciada_em: iniciadaEm,
    finalizada_em: null,
    duracao_min: null,
    itens,
    series: [],
    ultimo_resultado,
  }
}

/** Duração em minutos, como o backend: no mínimo 1. */
export function duracaoMin(inicio: string, fim: string): number {
  return Math.max(1, Math.round((new Date(fim).getTime() - new Date(inicio).getTime()) / 60_000))
}

/**
 * Resumo do fim do treino calculado no aparelho, para a sessão finalizada sem conexão. Recordes vêm vazios: só o
 * servidor sabe o histórico inteiro. Volume = carga × repetições das séries concluídas de peso_reps.
 */
export function resumoLocal(sessao: Sessao, series: Pick<Serie, 'exercicio_id' | 'carga_kg' | 'repeticoes' | 'concluida'>[], finalizadaEm: string): ResumoSessao {
  const metrica = new Map(sessao.itens.map((i) => [i.exercicio_id, i.metrica]))
  const concluidas = series.filter((s) => s.concluida)
  const volume = concluidas
    .filter((s) => metrica.get(s.exercicio_id) === 'peso_reps')
    .reduce((soma, s) => soma + (s.carga_kg ?? 0) * (s.repeticoes ?? 0), 0)
  return {
    sessao: { ...sessao, status: 'FINALIZADA', finalizada_em: finalizadaEm, duracao_min: duracaoMin(sessao.iniciada_em, finalizadaEm) },
    volume_total_kg: Math.round(volume * 100) / 100,
    series_concluidas: concluidas.length,
    exercicios_feitos: new Set(concluidas.map((s) => s.exercicio_id)).size,
    novos_recordes: [],
  }
}
