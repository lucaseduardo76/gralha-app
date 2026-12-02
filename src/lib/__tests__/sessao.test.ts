import { describe, expect, it } from '@jest/globals'
import { duracaoMin, resumoLocal, sessaoLocal } from '../sessao'
import type { Exercicio } from '../../types/domain'
import type { Treino, TreinoItem } from '../../types/treinos'

function item(id: string, exercicio: Partial<Exercicio>, alvos: Partial<TreinoItem> = {}): TreinoItem {
  return {
    id,
    ordem: 1,
    series_alvo: 3,
    repeticoes_alvo: 10,
    carga_alvo_kg: null,
    descanso_alvo_seg: 60,
    distancia_alvo_km: null,
    duracao_alvo_seg: null,
    observacoes: null,
    exercicio_ativo: true,
    exercicio: { metrica: 'peso_reps', thumbnail_url_female: null, thumbnail_url_male: 'm.webp', ...exercicio } as Exercicio,
    ...alvos,
  }
}

const treino: Treino = {
  id: 't1',
  plano_id: 'p1',
  nome: 'Pernas',
  origem: 'manual',
  editavel: true,
  modalidade: 'musculacao',
  dias_semana: [1],
  copiado_de_id: null,
  created_at: '2026-11-01T10:00:00Z',
  itens: [item('pr1', { id: 'agach', nome: 'Agachamento' }), item('pr2', { id: 'corrida', nome: 'Corrida', metrica: 'distancia_tempo' })],
}

describe('sessaoLocal', () => {
  it('monta a sessão do treino em cache, com o snapshot de cada item', () => {
    const ultimo = { sessao_id: 's0', data: '2026-11-28', series: [] }
    const s = sessaoLocal('s1', treino, '2026-12-01T10:00:00Z', { agach: ultimo, outro: ultimo })
    expect(s).toMatchObject({ id: 's1', treino_id: 't1', nome_treino: 'Pernas', status: 'EM_ANDAMENTO', iniciada_em: '2026-12-01T10:00:00Z', series: [] })
    expect(s.itens[0]).toMatchObject({ prescricao_id: 'pr1', exercicio_id: 'agach', nome: 'Agachamento', metrica: 'peso_reps', thumbnail_url: 'm.webp' })
    expect(Object.keys(s.ultimo_resultado)).toEqual(['agach'])
  })
})

describe('resumoLocal', () => {
  const sessao = sessaoLocal('s1', treino, '2026-12-01T10:00:00Z')

  it('soma o volume só das séries concluídas de carga e repetições', () => {
    const r = resumoLocal(
      sessao,
      [
        { exercicio_id: 'agach', carga_kg: 40, repeticoes: 10, concluida: true },
        { exercicio_id: 'agach', carga_kg: 42.5, repeticoes: 8, concluida: true },
        { exercicio_id: 'agach', carga_kg: 50, repeticoes: 5, concluida: false },
        { exercicio_id: 'corrida', carga_kg: null, repeticoes: null, concluida: true },
      ],
      '2026-12-01T10:47:00Z',
    )
    expect(r).toMatchObject({ volume_total_kg: 740, series_concluidas: 3, exercicios_feitos: 2, novos_recordes: [] })
    expect(r.sessao).toMatchObject({ status: 'FINALIZADA', finalizada_em: '2026-12-01T10:47:00Z', duracao_min: 47 })
  })
})

describe('duracaoMin', () => {
  it('arredonda e conta no mínimo 1 minuto, como o backend', () => {
    expect(duracaoMin('2026-12-01T10:00:00Z', '2026-12-01T10:00:20Z')).toBe(1)
    expect(duracaoMin('2026-12-01T10:00:00Z', '2026-12-01T11:00:00Z')).toBe(60)
  })
})
