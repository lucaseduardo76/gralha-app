import { describe, expect, it } from '@jest/globals'
import type { Prescricao } from '../../types/domain'
import {
  brParaIso,
  dataCurta,
  dataIsoLocal,
  diaEHora,
  diaSemanaHoje,
  diasSemanaTexto,
  duracao,
  inicioDaSemana,
  iniciais,
  isoParaBr,
  kg,
  MODALIDADE_LABEL,
  parseNumero,
  primeiroNome,
  resumoAlvos,
  resumoPrescricao,
  saudacao,
} from '../format'

/** Data local (sem fuso) para os testes não dependerem do fuso da máquina. */
const em = (ano: number, mes: number, dia: number, hora = 12) => new Date(ano, mes - 1, dia, hora)

const alvosVazios = { series_alvo: null, repeticoes_alvo: null, descanso_alvo_seg: null }

function prescricao(alvos: Partial<Prescricao>): Prescricao {
  return {
    id: 'p1',
    workout_day_id: 'd1',
    exercise_id: 'e1',
    ordem: 1,
    ...alvosVazios,
    distancia_alvo_km: null,
    duracao_alvo_seg: null,
    observacoes: null,
    exercicio: {} as Prescricao['exercicio'],
    ...alvos,
  }
}

describe('saudacao', () => {
  it('muda ao meio-dia e às 18h', () => {
    expect(saudacao(em(2026, 11, 30, 0))).toBe('Bom dia')
    expect(saudacao(em(2026, 11, 30, 11))).toBe('Bom dia')
    expect(saudacao(em(2026, 11, 30, 12))).toBe('Boa tarde')
    expect(saudacao(em(2026, 11, 30, 17))).toBe('Boa tarde')
    expect(saudacao(em(2026, 11, 30, 18))).toBe('Boa noite')
  })
})

describe('primeiroNome', () => {
  it('pega a primeira palavra e ignora espaços extras', () => {
    expect(primeiroNome('  Maria   da Silva ')).toBe('Maria')
  })

  it('devolve vazio sem nome', () => {
    expect(primeiroNome(null)).toBe('')
    expect(primeiroNome(undefined)).toBe('')
    expect(primeiroNome('')).toBe('')
  })
})

describe('iniciais', () => {
  it('usa a primeira e a última palavra, em maiúsculas', () => {
    expect(iniciais('maria da silva')).toBe('MS')
  })

  it('usa uma letra quando há só um nome', () => {
    expect(iniciais('Ana')).toBe('A')
  })

  it('mostra "?" sem nome', () => {
    expect(iniciais('   ')).toBe('?')
    expect(iniciais(null)).toBe('?')
  })
})

describe('MODALIDADE_LABEL', () => {
  it('tem rótulo para todas as modalidades', () => {
    expect(MODALIDADE_LABEL).toEqual({
      musculacao: 'Musculação',
      funcional_calistenia: 'Funcional',
      corrida_cardio: 'Cardio',
      mobilidade: 'Mobilidade',
    })
  })
})

describe('duracao', () => {
  it('formata segundos, minutos e minutos com resto', () => {
    expect(duracao(45)).toBe('45 s')
    expect(duracao(60)).toBe('1 min')
    expect(duracao(150)).toBe('2 min 30 s')
  })
})

describe('resumoPrescricao', () => {
  it('junta séries, repetições e descanso', () => {
    expect(resumoPrescricao(prescricao({ series_alvo: 4, repeticoes_alvo: 10, descanso_alvo_seg: 60 }))).toBe('4 × 10 · descanso 60 s')
  })

  it('mostra só as séries quando não há repetições', () => {
    expect(resumoPrescricao(prescricao({ series_alvo: 3 }))).toBe('3 séries')
  })

  it('formata distância e duração do cardio', () => {
    expect(resumoPrescricao(prescricao({ distancia_alvo_km: 5, duracao_alvo_seg: 1800 }))).toBe('5 km · 30 min')
  })

  it('mostra "Livre" sem nenhum alvo', () => {
    expect(resumoPrescricao(prescricao({}))).toBe('Livre')
  })
})

describe('resumoAlvos', () => {
  it('inclui a carga no formato brasileiro', () => {
    expect(resumoAlvos({ series_alvo: 4, repeticoes_alvo: 10, carga_alvo_kg: 42.5, descanso_alvo_seg: 90 })).toBe('4 × 10 · 42,5 kg · descanso 90 s')
  })

  it('mostra "Livre" sem nenhum alvo', () => {
    expect(resumoAlvos(alvosVazios)).toBe('Livre')
  })
})

describe('datas', () => {
  it('converte ISO para o formato brasileiro e volta', () => {
    expect(isoParaBr('1995-04-20')).toBe('20/04/1995')
    expect(brParaIso('20/04/1995')).toBe('1995-04-20')
    expect(brParaIso(' 20/04/1995 ')).toBe('1995-04-20')
  })

  it('trata vazio e formato inválido', () => {
    expect(isoParaBr(null)).toBe('')
    expect(brParaIso('20/4/1995')).toBeNull()
    expect(brParaIso('1995-04-20')).toBeNull()
  })

  it('mostra dia e mês abreviado', () => {
    const texto = dataCurta('2026-11-30T12:00:00')
    expect(texto).toMatch(/30/)
    expect(texto).toMatch(/nov/i)
  })
})

describe('dias da semana', () => {
  it('ordena os dias e usa os nomes curtos', () => {
    expect(diasSemanaTexto([5, 1, 3])).toBe('Seg · Qua · Sex')
  })

  it('trata nenhum dia e todos os dias', () => {
    expect(diasSemanaTexto([])).toBe('Sem dia fixo')
    expect(diasSemanaTexto([1, 2, 3, 4, 5, 6, 7])).toBe('Todos os dias')
  })

  it('não altera a lista recebida', () => {
    const dias = [5, 1]
    diasSemanaTexto(dias)
    expect(dias).toEqual([5, 1])
  })

  it('usa a numeração ISO, com domingo = 7', () => {
    expect(diaSemanaHoje(em(2026, 11, 30))).toBe(1) // segunda
    expect(diaSemanaHoje(em(2026, 11, 29))).toBe(7) // domingo
  })
})

describe('semana e horário', () => {
  it('formata a data local sem passar por UTC', () => {
    expect(dataIsoLocal(em(2026, 3, 5, 23))).toBe('2026-03-05')
  })

  it('volta para a segunda-feira da semana', () => {
    expect(inicioDaSemana(em(2026, 11, 30))).toBe('2026-11-30') // segunda
    expect(inicioDaSemana(em(2026, 12, 3))).toBe('2026-11-30') // quinta
    expect(inicioDaSemana(em(2026, 12, 6, 23))).toBe('2026-11-30') // domingo
    expect(inicioDaSemana(em(2027, 1, 1))).toBe('2026-12-28') // virada de ano
  })

  it('mostra o dia da semana em minúsculas e a hora com dois dígitos', () => {
    expect(diaEHora(new Date(2026, 11, 1, 9, 5))).toBe('terça às 09:05')
    expect(diaEHora(new Date(2026, 11, 6, 18, 30))).toBe('domingo às 18:30')
  })
})

describe('kg', () => {
  it('usa vírgula e omite casas desnecessárias', () => {
    expect(kg(40)).toBe('40')
    expect(kg(42.5)).toBe('42,5')
    expect(kg(42.125)).toBe('42,13')
  })
})

describe('parseNumero', () => {
  it('aceita vírgula ou ponto', () => {
    expect(parseNumero('42,5')).toBe(42.5)
    expect(parseNumero(' 42.5 ')).toBe(42.5)
  })

  it('devolve null para vazio ou inválido', () => {
    expect(parseNumero('')).toBeNull()
    expect(parseNumero('   ')).toBeNull()
    expect(parseNumero('abc')).toBeNull()
  })
})
