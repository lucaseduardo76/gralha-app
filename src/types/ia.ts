export type TipoPergunta = 'unica' | 'multipla' | 'numero' | 'texto'

export interface OpcaoPergunta {
  valor: string
  label: string
}

/** Pergunta do GET /ia/questionario: o app renderiza dinamicamente pelo `tipo`. */
export interface PerguntaIa {
  id: string
  titulo: string
  descricao: string | null
  tipo: TipoPergunta
  obrigatoria: boolean
  opcoes: OpcaoPergunta[]
  min: number | null
  max: number | null
  /** Resposta atual (pré-preenchida pelo perfil): string, string[], number ou null. */
  resposta: RespostaIa
}

export type RespostaIa = string | string[] | number | null

export interface QuestionarioIa {
  perguntas: PerguntaIa[]
}

export type StatusGeracao = 'PENDENTE' | 'CONCLUIDA' | 'FALHOU'

export interface GeracaoIa {
  geracao_id: string
  status: StatusGeracao
  plan_id: string | null
  erro: string | null
}

/** GET /ia/planos/{id} */
export interface PlanoIa {
  id: string
  nome: string
  ativo: boolean
  /** Gerado e ainda não aceito nem descartado (RF06): não aparece em nenhuma listagem. */
  pendente_revisao: boolean
  created_at: string
  redefinicoes_usadas: number
  redefinicoes_restantes: number
  limite_redefinicoes: number
  /** Preenchido quando o plano veio de uma redefinição: descartá-lo gasta a redefinição do plano base. */
  plano_anterior_id: string | null
  /** RD09: fator aplicado às séries (ex.: 0.85); null em planos gerados antes da regra. */
  fator_volume: number | null
  /** Soma dos pontos de recuperação (0 a 9); null em planos antigos. */
  pontos_recuperacao: number | null
  /** Motivos que pontuaram, em ordem fixa (ex.: "Sono ruim"); vazia quando não há. */
  motivos_recuperacao: string[]
}
