import { colors } from './theme'

/** Fadiga (0 a 100) abaixo da qual o grupo conta como recuperado (RD03). */
export const FADIGA_RECUPERADO = 30
/** Fadiga a partir da qual o grupo conta como cansado. */
export const FADIGA_CANSADO = 70

export interface EstadoRecuperacao {
  rotulo: 'Recuperado' | 'Em recuperação' | 'Cansado'
  cor: string
}

export function estadoRecuperacao(nivelFadiga: number): EstadoRecuperacao {
  if (nivelFadiga < FADIGA_RECUPERADO) return { rotulo: 'Recuperado', cor: colors.success }
  if (nivelFadiga < FADIGA_CANSADO) return { rotulo: 'Em recuperação', cor: colors.warning }
  return { rotulo: 'Cansado', cor: colors.danger }
}

/** Mostra a previsão só quando ela existe e ainda não passou. */
export function previsaoFutura(recuperadoEm: string | null, agora = new Date()): Date | null {
  if (!recuperadoEm) return null
  const data = new Date(recuperadoEm)
  return data.getTime() > agora.getTime() ? data : null
}
