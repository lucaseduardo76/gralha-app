import type { FaseLesao, PapelExercicioLesao, RegiaoCorpo } from '../types/domain'
import { REGIAO_LABEL } from '../types/domain'

export const FASE_LABEL: Record<FaseLesao, string> = {
  fortalecimento: 'Fortalecimento',
  reintroducao: 'Reintrodução',
  liberado: 'Liberado',
  pausada: 'Pausada',
}

/** Texto curto abaixo da fase, no Perfil. Vocabulário: nada de "tratamento", "reabilitação" ou "fisioterapia". */
export const EXPLICACAO_FASE: Record<FaseLesao, string> = {
  fortalecimento: 'Exercícios leves para fortalecer a região. Os que podem piorar a dor ficam de fora por enquanto.',
  reintroducao: 'Exercícios da região voltam aos poucos, em versões mais seguras.',
  liberado: 'Treino normal, com um exercício de fortalecimento como aquecimento.',
  pausada: 'Você relatou dor alta. Procure um profissional antes de voltar a treinar essa região.',
}

/** Ordem de progresso; "pausada" fica fora, porque entra e sai por regras próprias. */
const ORDEM: Partial<Record<FaseLesao, number>> = { fortalecimento: 0, reintroducao: 1, liberado: 2 }

/**
 * Mensagem curta depois do check-in quando a fase mudou; null quando não mudou ou quando foi para "pausada" (nesse
 * caso o app mostra o alerta para procurar um profissional).
 */
export function mensagemMudancaFase(regiao: RegiaoCorpo, anterior: FaseLesao, atual: FaseLesao): string | null {
  const de = ORDEM[anterior]
  const para = ORDEM[atual]
  if (anterior === atual || para === undefined) return null
  const nome = REGIAO_LABEL[regiao]
  if (de !== undefined && para < de) return `${nome}: voltamos para a fase de ${FASE_LABEL[atual].toLowerCase()} para ir com calma.`
  if (atual === 'liberado') return `${nome}: região liberada para o treino normal.`
  return `${nome}: você avançou para a fase de ${FASE_LABEL[atual].toLowerCase()}.`
}

export function alertaProfissional(regiao: RegiaoCorpo): string {
  return `Dor alta em ${REGIAO_LABEL[regiao].toLowerCase()}. Procure um ortopedista, fisioterapeuta ou médico antes de continuar treinando essa região. O GralhaFit não substitui avaliação profissional.`
}

/** O exercício fortalece alguma das regiões com lesão ativa: entra no treino com o rótulo "Fortalecimento". */
export function ehFortalecimento(
  papeis: { regiao_corpo: RegiaoCorpo; papel: PapelExercicioLesao }[] | undefined,
  regioesAtivas: ReadonlySet<RegiaoCorpo>,
): boolean {
  return (papeis ?? []).some((p) => p.papel === 'fortalece' && regioesAtivas.has(p.regiao_corpo))
}

/** A fase mudou depois que o plano foi gerado: o plano atual ainda não a reflete. */
export function faseMaisNovaQuePlano(faseDesde: string, planoCriadoEm: string | null | undefined): boolean {
  return !!planoCriadoEm && new Date(faseDesde).getTime() > new Date(planoCriadoEm).getTime()
}

/** Regiões com lesão ativa que o exercício usa (qualquer papel), na ordem de REGIAO_LABEL. */
export function regioesLesionadasUsadas(
  papeis: { regiao_corpo: RegiaoCorpo; papel: PapelExercicioLesao }[] | undefined,
  regioesAtivas: ReadonlySet<RegiaoCorpo>,
): RegiaoCorpo[] {
  const usadas = new Set((papeis ?? []).map((p) => p.regiao_corpo).filter((r) => regioesAtivas.has(r)))
  return (Object.keys(REGIAO_LABEL) as RegiaoCorpo[]).filter((r) => usadas.has(r))
}

/** "Este exercício usa joelhos, que está com lesão ativa." / "... joelhos e quadris, que estão ..." */
export function avisoRegiaoLesionada(regioes: RegiaoCorpo[]): string {
  const nomes = regioes.map((r) => REGIAO_LABEL[r].toLowerCase())
  const lista = nomes.length > 1 ? `${nomes.slice(0, -1).join(', ')} e ${nomes[nomes.length - 1]}` : nomes[0]
  return `Este exercício usa ${lista}, ${nomes.length > 1 ? 'que estão' : 'que está'} com lesão ativa.`
}
