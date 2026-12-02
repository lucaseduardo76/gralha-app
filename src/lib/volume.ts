/** RD09: percentual de redução do volume, ou null quando o fator não reduz nada (ausente ou ≥ 1). */
export function reducaoVolume(fator: number | null): number | null {
  if (fator == null || fator >= 1) return null
  return Math.round((1 - fator) * 100)
}

/** ["Sono ruim", "Estresse alto", "Idade a partir de 45 anos"] → "sono ruim, estresse alto e idade a partir de 45 anos". */
export function listaDeMotivos(motivos: string[]): string {
  const minusculos = motivos.map((m) => m.charAt(0).toLowerCase() + m.slice(1))
  if (minusculos.length <= 1) return minusculos.join('')
  return `${minusculos.slice(0, -1).join(', ')} e ${minusculos[minusculos.length - 1]}`
}
