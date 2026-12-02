import { useNavigation, type NavigationProp } from '@react-navigation/native'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ShieldAlert, Wand2 } from 'lucide-react-native'
import { useState } from 'react'
import { Text, View } from 'react-native'
import { getPlanoIa } from '../api/ia'
import { enviarCheckinsLesao } from '../api/sessoes'
import { listarTreinos } from '../api/treinos'
import { liberarRegiao, retomarRegiao } from '../api/usuarios'
import { useFasesLesoes } from '../hooks/useFasesLesoes'
import { toApiError } from '../lib/api'
import { adicionarNaFila } from '../lib/fila'
import { uuid } from '../lib/uuid'
import { dataCurta } from '../lib/format'
import { alertaProfissional, EXPLICACAO_FASE, faseMaisNovaQuePlano, FASE_LABEL, mensagemMudancaFase } from '../lib/lesoes'
import { colors } from '../lib/theme'
import type { AppStackParams } from '../navigation/types'
import { REGIAO_LABEL, type FaseRegiao, type RegiaoCorpo, type ResultadoCheckin } from '../types/domain'
import { corDaDor, SeletorDor } from './avaliacoes'
import { ConfirmSheet } from './treinos'
import { Button, Chip, SectionHeader } from './ui'

/** Quando a fase muda, o plano da IA precisa ser gerado de novo para refletir a regra nova. */
function invalidarDepoisDaFase(queryClient: ReturnType<typeof useQueryClient>) {
  return Promise.all([['lesoes-fases'], ['treinos'], ['hoje'], ['treinos-substitutos']].map((queryKey) => queryClient.invalidateQueries({ queryKey })))
}

/**
 * Fim do treino (F5): pergunta a dor de cada região com lesão ativa. O backend avalia as fases na hora; o app mostra
 * o que mudou e o alerta para procurar um profissional quando a dor for alta. Não aparece sem lesão ativa.
 */
export function CheckinRegioes({ sessaoId, offline = false }: { sessaoId: string; offline?: boolean }) {
  const queryClient = useQueryClient()
  const fases = useFasesLesoes()
  const [niveis, setNiveis] = useState<Partial<Record<RegiaoCorpo, number>>>({})
  const [resultado, setResultado] = useState<ResultadoCheckin[] | null>(null)
  const [naFila, setNaFila] = useState(false)

  const enviar = useMutation({
    mutationFn: async () => {
      const checkins = (fases.data ?? []).map((f) => ({ regiao_corpo: f.regiao_corpo, nivel_dor: niveis[f.regiao_corpo]! }))
      if (!offline) return enviarCheckinsLesao(sessaoId, checkins)
      // F7: sem conexão vai pela fila; a mudança de fase e o alerta só existem depois que o servidor avaliar.
      await adicionarNaFila({ id: uuid(), tipo: 'checkins_lesao', sessao_id: sessaoId, corpo: { checkins } })
      return null
    },
    onSuccess: async (r) => {
      if (!r) return setNaFila(true)
      setResultado(r)
      await invalidarDepoisDaFase(queryClient)
    },
  })

  if (!fases.data?.length) return null
  const completo = fases.data.every((f) => niveis[f.regiao_corpo] !== undefined)

  if (naFila)
    return (
      <View className="gap-2 rounded-3xl bg-surface p-5 dark:bg-surface-dark">
        <Text className="font-bold text-lg text-ink dark:text-ink-dark">Regiões sensíveis registradas</Text>
        <Text className="font-medium text-sm text-muted dark:text-muted-dark">As fases são atualizadas quando você estiver conectado.</Text>
      </View>
    )

  if (resultado) {
    const mudancas = resultado.map((r) => mensagemMudancaFase(r.regiao_corpo, r.fase_anterior, r.fase_atual)).filter((m): m is string => !!m)
    const alertas = resultado.filter((r) => r.recomendar_profissional)
    // Ir para "pausada" não tem mensagem própria (o alerta acima cobre), mas também não é "nada mudou".
    const nadaMudou = !resultado.some((r) => r.mudou)
    return (
      <View className="gap-3">
        {alertas.map((r) => (
          <View key={r.regiao_corpo} className="flex-row gap-3 rounded-3xl bg-danger/15 p-4">
            <ShieldAlert size={22} color={colors.danger} />
            <Text className="flex-1 font-semibold text-sm text-ink dark:text-ink-dark">{alertaProfissional(r.regiao_corpo)}</Text>
          </View>
        ))}
        {(mudancas.length > 0 || nadaMudou) && (
          <View className="gap-2 rounded-3xl bg-surface p-5 dark:bg-surface-dark">
            <Text className="font-bold text-lg text-ink dark:text-ink-dark">Regiões sensíveis registradas</Text>
            {mudancas.map((m) => (
              <Text key={m} className="font-medium text-sm text-ink dark:text-ink-dark">
                {m}
              </Text>
            ))}
            {nadaMudou && <Text className="font-medium text-sm text-muted dark:text-muted-dark">Obrigado. As fases continuam as mesmas.</Text>}
          </View>
        )}
      </View>
    )
  }

  return (
    <View className="gap-4 rounded-3xl bg-surface p-5 dark:bg-surface-dark">
      <Text className="font-bold text-lg text-ink dark:text-ink-dark">Como estão suas regiões sensíveis?</Text>
      <Text className="text-sm text-muted dark:text-muted-dark">De 0 (sem dor) a 10 (dor máxima), como cada região ficou neste treino.</Text>
      {fases.data.map((f) => (
        <View key={f.regiao_corpo} className="gap-2">
          <Text className="font-semibold text-base text-ink dark:text-ink-dark">{REGIAO_LABEL[f.regiao_corpo]}</Text>
          <SeletorDor valor={niveis[f.regiao_corpo] ?? null} onChange={(n) => setNiveis((v) => ({ ...v, [f.regiao_corpo]: n }))} />
        </View>
      ))}
      {enviar.isError && <Text className="text-sm text-danger">{toApiError(enviar.error).message}</Text>}
      <Button title="Enviar" onPress={() => enviar.mutate()} disabled={!completo} loading={enviar.isPending} />
    </View>
  )
}

/** Perfil (F5): fase de cada região com lesão ativa, os últimos níveis de dor e as ações manuais. */
export function RegioesSensiveis() {
  const fases = useFasesLesoes()
  // Plano da IA ativo: se a fase mudou depois dele, o plano ainda não reflete a fase nova.
  const treinosIa = useQuery({ queryKey: ['treinos', 'gerado_automatico'], queryFn: () => listarTreinos('gerado_automatico'), enabled: !!fases.data?.length })
  const planoId = treinosIa.data?.[0]?.plano_id
  const plano = useQuery({ queryKey: ['plano-ia', planoId], queryFn: () => getPlanoIa(planoId!), enabled: !!planoId })

  if (!fases.data?.length) return null
  return (
    <View className="gap-3">
      <SectionHeader title="Regiões sensíveis" />
      {fases.data.map((f) => (
        <CartaoRegiao key={f.regiao_corpo} fase={f} planoId={planoId} planoCriadoEm={plano.data?.created_at} />
      ))}
    </View>
  )
}

function CartaoRegiao({ fase, planoId, planoCriadoEm }: { fase: FaseRegiao; planoId: string | undefined; planoCriadoEm: string | undefined }) {
  const queryClient = useQueryClient()
  const navigation = useNavigation<NavigationProp<AppStackParams>>()
  const [confirmar, setConfirmar] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const nome = REGIAO_LABEL[fase.regiao_corpo]

  const acao = useMutation({
    mutationFn: (tipo: 'liberar' | 'retomar') => (tipo === 'liberar' ? liberarRegiao(fase.regiao_corpo) : retomarRegiao(fase.regiao_corpo)),
    onSuccess: async () => {
      setConfirmar(false)
      setErro(null)
      await invalidarDepoisDaFase(queryClient)
    },
    onError: (e) => {
      setConfirmar(false)
      setErro(toApiError(e).message)
    },
  })

  return (
    <View className="gap-3 rounded-3xl bg-surface p-4 dark:bg-surface-dark">
      <View className="flex-row items-center justify-between gap-3">
        <Text className="font-bold text-lg text-ink dark:text-ink-dark">{nome}</Text>
        <Chip label={FASE_LABEL[fase.fase]} active />
      </View>
      <Text className="font-medium text-sm text-muted dark:text-muted-dark">{EXPLICACAO_FASE[fase.fase]}</Text>
      {/* dataCurta já termina em ponto ("01 de dez."). */}
      <Text className="font-semibold text-xs text-muted dark:text-muted-dark">Nesta fase desde {dataCurta(fase.fase_desde)}</Text>
      {!!fase.ultimos_checkins.length && (
        <View className="flex-row items-center gap-2">
          <Text className="font-semibold text-xs text-muted dark:text-muted-dark">Últimas dores:</Text>
          {/* O mais antigo à esquerda, como uma linha do tempo. */}
          {[...fase.ultimos_checkins].reverse().map((c) => (
            <View key={c.created_at} className="h-7 w-7 items-center justify-center rounded-full" style={{ backgroundColor: corDaDor(c.nivel_dor) }}>
              <Text className="font-bold text-xs text-white">{c.nivel_dor}</Text>
            </View>
          ))}
        </View>
      )}

      {faseMaisNovaQuePlano(fase.fase_desde, planoCriadoEm) && (
        <View className="gap-2 rounded-2xl bg-primary/10 p-3">
          <Text className="font-semibold text-sm text-ink dark:text-ink-dark">Gere ou redefina o plano para aplicar a nova fase.</Text>
          {planoId && <Button title="Ajustar o plano da IA" icon={Wand2} variant="outline" small onPress={() => navigation.navigate('IaRedefinir', { planoId })} />}
        </View>
      )}

      {erro && <Text className="text-sm text-danger">{erro}</Text>}
      {fase.fase === 'pausada' && (
        <Button title="A dor diminuiu, quero voltar aos poucos" variant="secondary" small loading={acao.isPending && acao.variables === 'retomar'} onPress={() => acao.mutate('retomar')} />
      )}
      {fase.fase !== 'liberado' && (
        <Button title="Fui liberado por médico ou fisioterapeuta" variant="outline" small onPress={() => setConfirmar(true)} />
      )}

      <ConfirmSheet
        visible={confirmar}
        title="Região liberada"
        message={`Confirma que um médico ou fisioterapeuta liberou ${nome.toLowerCase()} para o treino normal?`}
        confirmLabel="Confirmar"
        loading={acao.isPending && acao.variables === 'liberar'}
        onConfirm={() => acao.mutate('liberar')}
        onClose={() => setConfirmar(false)}
      />
    </View>
  )
}
