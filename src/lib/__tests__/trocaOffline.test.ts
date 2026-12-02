import { describe, expect, it } from '@jest/globals'
import { substitutosOffline, trocarNaSessaoLocal } from '../trocaOffline'
import type { Exercicio } from '../../types/domain'
import type { ItemSnapshot, Sessao } from '../../types/sessoes'

const item = (exercicio_id: string, extra: Partial<ItemSnapshot> = {}): ItemSnapshot => ({
  prescricao_id: `p-${exercicio_id}`,
  exercicio_id,
  exercicio_original_id: null,
  nome: exercicio_id,
  metrica: 'peso_reps',
  ordem: 1,
  series_alvo: 3,
  repeticoes_alvo: 10,
  carga_alvo_kg: 40,
  descanso_alvo_seg: 60,
  distancia_alvo_km: null,
  duracao_alvo_seg: null,
  thumbnail_url: null,
  ...extra,
})

const sessao: Sessao = {
  id: 's1',
  treino_id: 't1',
  nome_treino: 'Pernas',
  origem: 'manual',
  status: 'EM_ANDAMENTO',
  iniciada_em: '2026-12-01T10:00:00Z',
  finalizada_em: null,
  duracao_min: null,
  itens: [item('agach'), item('stiff')],
  series: [
    { exercicio_id: 'agach', prescricao_id: 'p-agach', numero_serie: 1, carga_kg: 40, repeticoes: 10, duracao_seg: null, distancia_km: null, concluida: true },
    { exercicio_id: 'stiff', prescricao_id: 'p-stiff', numero_serie: 1, carga_kg: 30, repeticoes: 10, duracao_seg: null, distancia_km: null, concluida: true },
  ],
  ultimo_resultado: { agach: { sessao_id: 's0', data: '2026-11-28', series: [] } },
}

const ex = (id: string, metrica: Exercicio['metrica'] = 'peso_reps') =>
  ({ id, nome: `Nome ${id}`, metrica, thumbnail_url_female: null, thumbnail_url_male: `${id}.webp` }) as Exercicio

describe('substitutosOffline', () => {
  it('tira o exercício atual e os que já estão na sessão, mantendo a ordem', () => {
    expect(substitutosOffline(['agach', 'leg', 'stiff', 'hack'], 'agach', ['agach', 'stiff'])).toEqual(['leg', 'hack'])
  })

  it('oferece voltar ao planejado depois de uma troca', () => {
    // A lista do item começa pelo planejado; o item agora está em "leg".
    expect(substitutosOffline(['agach', 'leg', 'hack'], 'leg', ['leg', 'stiff'])).toEqual(['agach', 'hack'])
  })

  it('sem lista baixada, não oferece nada', () => {
    expect(substitutosOffline(undefined, 'agach', [])).toEqual([])
  })
})

describe('trocarNaSessaoLocal', () => {
  it('troca o item, guarda o planejado e apaga só as séries de quem saiu', () => {
    const s = trocarNaSessaoLocal(sessao, 'agach', ex('leg'))
    expect(s.itens[0]).toMatchObject({ exercicio_id: 'leg', exercicio_original_id: 'agach', nome: 'Nome leg', thumbnail_url: 'leg.webp', carga_alvo_kg: 40 })
    expect(s.itens[1].exercicio_id).toBe('stiff')
    expect(s.series.map((x) => x.exercicio_id)).toEqual(['stiff'])
    expect(s.ultimo_resultado.agach).toBeUndefined()
  })

  it('voltar ao planejado limpa o exercicio_original_id', () => {
    const trocada = trocarNaSessaoLocal(sessao, 'agach', ex('leg'))
    expect(trocarNaSessaoLocal(trocada, 'leg', ex('agach')).itens[0].exercicio_original_id).toBeNull()
  })

  it('troca em cadeia continua lembrando o planejado', () => {
    const duas = trocarNaSessaoLocal(trocarNaSessaoLocal(sessao, 'agach', ex('leg')), 'leg', ex('hack'))
    expect(duas.itens[0]).toMatchObject({ exercicio_id: 'hack', exercicio_original_id: 'agach' })
  })

  it('com métrica diferente, fica só com os alvos da métrica nova', () => {
    const s = trocarNaSessaoLocal(sessao, 'agach', ex('prancha', 'sustentacao'))
    expect(s.itens[0]).toMatchObject({ metrica: 'sustentacao', series_alvo: 3, repeticoes_alvo: null, carga_alvo_kg: null, duracao_alvo_seg: null })
  })
})
