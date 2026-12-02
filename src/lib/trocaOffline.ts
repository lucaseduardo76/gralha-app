import type { Exercicio } from '../types/domain'
import type { ItemSnapshot, Sessao } from '../types/sessoes'

/**
 * Substitutos de um item sem conexão (F7), a partir da lista que o backend pré-calculou para a prescrição
 * (GET /treinos/substitutos, que começa pelo exercício planejado do item). Tira o exercício atual do item e os que
 * já estão na sessão (o servidor recusaria repetir), mantendo a ordem da regra.
 */
export function substitutosOffline(lista: string[] | undefined, atual: string, naSessao: string[]): string[] {
  const ocupados = new Set(naSessao)
  return (lista ?? []).filter((id) => id !== atual && !ocupados.has(id))
}

/**
 * A sessão do aparelho depois de trocar um item sem conexão, como o servidor fará ao receber a troca: o item passa a
 * ser o exercício novo (guardando o planejado em exercicio_original_id, que volta a null ao voltar a ele), as séries
 * do exercício que saiu são apagadas e os alvos ficam só os da métrica do novo (RD07; carga só em peso_reps).
 */
export function trocarNaSessaoLocal(sessao: Sessao, saindo: string, novo: Exercicio): Sessao {
  const itens = sessao.itens.map((i): ItemSnapshot => {
    if (i.exercicio_id !== saindo) return i
    const planejado = i.exercicio_original_id ?? i.exercicio_id
    const mesmaMetrica = novo.metrica === i.metrica
    return {
      ...i,
      exercicio_id: novo.id,
      exercicio_original_id: novo.id === planejado ? null : planejado,
      nome: novo.nome,
      metrica: novo.metrica,
      thumbnail_url: novo.thumbnail_url_female ?? novo.thumbnail_url_male,
      repeticoes_alvo: mesmaMetrica || novo.metrica === 'peso_reps' ? i.repeticoes_alvo : null,
      carga_alvo_kg: novo.metrica === 'peso_reps' && mesmaMetrica ? i.carga_alvo_kg : null,
      distancia_alvo_km: novo.metrica === 'distancia_tempo' && mesmaMetrica ? i.distancia_alvo_km : null,
      duracao_alvo_seg: novo.metrica !== 'peso_reps' && mesmaMetrica ? i.duracao_alvo_seg : null,
    }
  })
  const ultimo = { ...sessao.ultimo_resultado }
  delete ultimo[saindo]
  return { ...sessao, itens, series: sessao.series.filter((s) => s.exercicio_id !== saindo), ultimo_resultado: ultimo }
}
