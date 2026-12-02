import { useQuery } from '@tanstack/react-query'
import { Dumbbell, Flame } from 'lucide-react-native'
import { useState } from 'react'
import { RefreshControl, ScrollView, Text, View } from 'react-native'
import { getRecuperacao, getSemana } from '../../api/acompanhamento'
import { getPerfil } from '../../api/usuarios'
import { Grafico } from '../../components/Grafico'
import { CorpoRecuperacao, LinhaDaSemana, RadarDistribuicao, SeletorSemana } from '../../components/progresso'
import { AppHeader, Chip, ErrorState, Loading, Screen, SectionHeader } from '../../components/ui'
import { toApiError } from '../../lib/api'
import { DIA_SEMANA_CURTO, dataIsoLocal, inicioDaSemana } from '../../lib/format'
import { diasDaSemana, seriesPorEixo, somarSemanas } from '../../lib/progresso'
import { colors } from '../../lib/theme'
import type { DiaDaSemana } from '../../types/acompanhamento'

/** Métricas do gráfico por dia. Calorias ficam de fora: o app não tem como medir. */
const METRICAS = {
  tempo: { rotulo: 'Tempo', unidade: 'min', valor: (d: DiaDaSemana) => d.duracao_min },
  volume: { rotulo: 'Volume', unidade: 'kg', valor: (d: DiaDaSemana) => d.volume_kg },
  repeticoes: { rotulo: 'Repetições', unidade: '', valor: (d: DiaDaSemana) => d.repeticoes },
} as const
type Metrica = keyof typeof METRICAS

/**
 * Progresso da semana: dias com treino, totais, gráfico por dia, recuperação muscular (só na semana atual, porque é
 * um estado do momento) e distribuição de séries por região do corpo.
 */
export function ProgressoScreen() {
  const semanaAtual = inicioDaSemana()
  const [inicio, setInicio] = useState(semanaAtual)
  const [metrica, setMetrica] = useState<Metrica>('tempo')
  const ehAtual = inicio === semanaAtual

  const semana = useQuery({ queryKey: ['semana', inicio], queryFn: () => getSemana(inicio) })
  const recuperacao = useQuery({ queryKey: ['recuperacao'], queryFn: getRecuperacao, enabled: ehAtual })
  const perfil = useQuery({ queryKey: ['perfil'], queryFn: getPerfil, staleTime: 5 * 60_000 })

  const atualizar = () => {
    void semana.refetch()
    if (ehAtual) void recuperacao.refetch()
  }

  const dias = diasDaSemana(inicio)
  const dados = semana.data
  const comTreino = new Set((dados?.dias ?? []).filter((d) => d.sessoes > 0).map((d) => d.data))
  const m = METRICAS[metrica]
  const pontos = dias.map((dia, i) => {
    const d = dados?.dias.find((x) => x.data === dia)
    return { rotulo: DIA_SEMANA_CURTO[i + 1], valor: d ? m.valor(d) : 0 }
  })

  return (
    <Screen>
      <AppHeader title="Progresso" />
      <ScrollView
        contentContainerStyle={{ padding: 24, gap: 24, paddingBottom: 48 }}
        refreshControl={<RefreshControl refreshing={semana.isRefetching} onRefresh={atualizar} tintColor={colors.primary} />}
      >
        <View className="gap-5">
          <SeletorSemana
            inicio={inicio}
            fim={dias[6]}
            atual={ehAtual}
            onAnterior={() => setInicio((s) => somarSemanas(s, -1))}
            onSeguinte={() => setInicio((s) => (s === semanaAtual ? s : somarSemanas(s, 1)))}
          />
          <LinhaDaSemana dias={dias} comTreino={comTreino} hoje={dataIsoLocal(new Date())} />
        </View>

        {semana.isLoading ? (
          <Loading />
        ) : semana.isError || !dados ? (
          <ErrorState message={toApiError(semana.error).message} onRetry={() => semana.refetch()} />
        ) : (
          <>
            <View className="flex-row gap-3">
              <Total icon={Dumbbell} valor={String(dados.total_sessoes)} rotulo={dados.total_sessoes === 1 ? 'treino na semana' : 'treinos na semana'} />
              <Total
                icon={Flame}
                valor={String(dados.sequencia_semanas)}
                rotulo={dados.sequencia_semanas === 1 ? 'semana seguida' : 'semanas seguidas'}
                cor={colors.warning}
              />
            </View>

            <View className="gap-3">
              <SectionHeader title="Por dia" />
              <View className="flex-row gap-2">
                {(Object.keys(METRICAS) as Metrica[]).map((k) => (
                  <Chip key={k} label={METRICAS[k].rotulo} active={metrica === k} onPress={() => setMetrica(k)} />
                ))}
              </View>
              <View className="rounded-3xl bg-surface p-3 dark:bg-surface-dark">
                <Grafico pontos={dados.total_sessoes ? pontos : []} tipo="barras" unidade={m.unidade} vazio="Nenhum treino nesta semana." />
              </View>
            </View>

            {ehAtual && (
              <View className="gap-3">
                <SectionHeader title="Recuperação muscular" />
                <View className="rounded-3xl bg-surface p-4 dark:bg-surface-dark">
                  {recuperacao.isLoading ? (
                    <Loading />
                  ) : recuperacao.isError || !recuperacao.data ? (
                    <ErrorState message={toApiError(recuperacao.error).message} onRetry={() => recuperacao.refetch()} />
                  ) : (
                    <CorpoRecuperacao grupos={recuperacao.data} feminino={perfil.data?.genero === 'feminino'} />
                  )}
                </View>
              </View>
            )}

            <View className="gap-3">
              <SectionHeader title="Distribuição muscular" />
              <View className="gap-2 rounded-3xl bg-surface p-4 dark:bg-surface-dark">
                <RadarDistribuicao valores={seriesPorEixo(dados.series_por_grupo)} />
                <Text className="text-center font-medium text-xs text-muted dark:text-muted-dark">Séries concluídas na semana, por região do corpo.</Text>
              </View>
            </View>
          </>
        )}
      </ScrollView>
    </Screen>
  )
}

function Total({ icon: Icon, valor, rotulo, cor = colors.primary }: { icon: typeof Dumbbell; valor: string; rotulo: string; cor?: string }) {
  return (
    <View className="flex-1 gap-2 rounded-3xl bg-surface p-4 dark:bg-surface-dark">
      <Icon size={22} color={cor} />
      <Text className="font-bold text-3xl text-ink dark:text-ink-dark">{valor}</Text>
      <Text className="font-medium text-sm text-muted dark:text-muted-dark">{rotulo}</Text>
    </View>
  )
}
