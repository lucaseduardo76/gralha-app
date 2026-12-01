import { useQuery } from '@tanstack/react-query'
import { BatteryFull } from 'lucide-react-native'
import { RefreshControl, ScrollView, Text, View } from 'react-native'
import { getRecuperacao } from '../../api/acompanhamento'
import { EmptyState, ErrorState, Loading } from '../../components/ui'
import { toApiError } from '../../lib/api'
import { diaEHora } from '../../lib/format'
import { estadoRecuperacao, ordenarPorFadiga, previsaoFutura } from '../../lib/recuperacao'
import { colors } from '../../lib/theme'
import type { RecuperacaoGrupo } from '../../types/acompanhamento'

/**
 * Recuperação muscular (RF16, RD03): fadiga estimada de cada grupo pelo volume dos treinos, do mais cansado para o
 * mais recuperado. O backend devolve todos os grupos do catálogo; os nunca treinados vêm com fadiga 0.
 */
export function RecuperacaoScreen() {
  const recuperacao = useQuery({ queryKey: ['recuperacao'], queryFn: getRecuperacao })

  if (recuperacao.isLoading) return <Loading />
  if (recuperacao.isError || !recuperacao.data)
    return <ErrorState message={toApiError(recuperacao.error).message} onRetry={() => recuperacao.refetch()} />

  // Sem nenhum estímulo registrado, a lista só teria grupos zerados: mostra o estado vazio.
  const treinados = recuperacao.data.filter((g) => g.ultimo_estimulo)
  const grupos = ordenarPorFadiga(recuperacao.data)

  return (
    <ScrollView
      className="flex-1 bg-background dark:bg-background-dark"
      contentContainerStyle={{ padding: 24, gap: 12, paddingBottom: 48, flexGrow: 1 }}
      refreshControl={<RefreshControl refreshing={recuperacao.isRefetching} onRefresh={() => { void recuperacao.refetch() }} tintColor={colors.primary} />}
    >
      {treinados.length === 0 ? (
        <View className="flex-1 justify-center">
          <EmptyState icon={BatteryFull} title="Tudo recuperado" message="Os grupos musculares aparecem aqui depois que você finalizar um treino." />
        </View>
      ) : (
        grupos.map((g) => <CartaoRecuperacao key={g.muscle_group_id} grupo={g} />)
      )}
      <Text className="mt-2 text-center font-medium text-sm text-muted dark:text-muted-dark">
        Estimativa feita pelo volume dos seus treinos. Se sentir dor ou cansaço fora do normal, descanse.
      </Text>
    </ScrollView>
  )
}

function CartaoRecuperacao({ grupo }: { grupo: RecuperacaoGrupo }) {
  const estado = estadoRecuperacao(grupo.nivel_fadiga)
  const previsao = previsaoFutura(grupo.recuperado_em_estimado)
  const fadiga = Math.min(100, Math.max(0, grupo.nivel_fadiga))
  return (
    <View className="gap-3 rounded-3xl bg-surface p-4 dark:bg-surface-dark">
      <View className="flex-row items-center justify-between gap-3">
        <Text className="flex-1 font-bold text-lg text-ink dark:text-ink-dark">{grupo.nome}</Text>
        <View className="rounded-full px-3 py-1" style={{ backgroundColor: `${estado.cor}33` }}>
          <Text className="font-bold text-xs text-ink dark:text-ink-dark">{estado.rotulo}</Text>
        </View>
      </View>
      <View
        className="h-2.5 overflow-hidden rounded-full bg-elevated dark:bg-elevated-dark"
        accessibilityRole="progressbar"
        accessibilityLabel={`Fadiga de ${grupo.nome}`}
        accessibilityValue={{ min: 0, max: 100, now: fadiga }}
      >
        <View className="h-2.5 rounded-full" style={{ width: `${fadiga}%`, backgroundColor: estado.cor }} />
      </View>
      {previsao && <Text className="font-medium text-sm text-muted dark:text-muted-dark">Recuperado por volta de {diaEHora(previsao)}</Text>}
    </View>
  )
}
