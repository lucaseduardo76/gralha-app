import type { NativeStackScreenProps } from '@react-navigation/native-stack'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Minus, Plus, Target } from 'lucide-react-native'
import { useEffect, useState } from 'react'
import { Pressable, ScrollView, Text, View } from 'react-native'
import { getMetasVolume, getProgresso, salvarMetasVolume } from '../../api/acompanhamento'
import { listarGruposMusculares } from '../../api/catalogo'
import { Button, EmptyState, ErrorState, Loading } from '../../components/ui'
import { toApiError } from '../../lib/api'
import { inicioDaSemana } from '../../lib/format'
import { colors } from '../../lib/theme'
import type { AppStackParams } from '../../navigation/types'
import type { GrupoMuscular } from '../../types/domain'

/** Passo do controle e teto da interface (o backend aceita até 100). */
const PASSO = 2
const META_MAXIMA_TELA = 40

type Metas = Record<number, number>

/**
 * Metas de volume semanal (RF17): séries por semana para cada grupo muscular. O progresso da semana vem de
 * `volume_semanal` do GET /usuarios/me/progresso, a partir da segunda-feira atual.
 */
export function MetasVolumeScreen({ navigation }: NativeStackScreenProps<AppStackParams, 'MetasVolume'>) {
  const queryClient = useQueryClient()
  const semana = inicioDaSemana()
  const grupos = useQuery({ queryKey: ['grupos-musculares'], queryFn: listarGruposMusculares, staleTime: Infinity })
  const metasSalvas = useQuery({ queryKey: ['metas-volume'], queryFn: getMetasVolume })
  const progresso = useQuery({ queryKey: ['metas-volume', 'progresso', semana], queryFn: () => getProgresso(semana) })
  const [metas, setMetas] = useState<Metas | null>(null)
  const [erro, setErro] = useState<string | null>(null)

  // Copia as metas salvas para o estado editável uma vez; depois o usuário mexe à vontade até salvar.
  useEffect(() => {
    if (metasSalvas.data && metas === null)
      setMetas(Object.fromEntries(metasSalvas.data.map((m) => [m.muscle_group_id, m.meta_series_semana])))
  }, [metasSalvas.data, metas])

  const salvar = useMutation({
    mutationFn: () =>
      salvarMetasVolume(
        Object.entries(metas ?? {})
          .filter(([, meta]) => meta > 0)
          .map(([grupo, meta]) => ({ muscle_group_id: Number(grupo), meta_series_semana: meta })),
      ),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['metas-volume'] })
      navigation.goBack()
    },
    onError: (e) => setErro(toApiError(e).message),
  })

  const falha = [grupos, metasSalvas, progresso].find((q) => q.isError)
  if (falha) return <ErrorState message={toApiError(falha.error).message} onRetry={() => falha.refetch()} />
  if (grupos.isLoading || metasSalvas.isLoading || progresso.isLoading || metas === null) return <Loading />

  const seriesNaSemana: Record<number, number> = {}
  for (const v of progresso.data?.volume_semanal ?? []) if (v.semana_inicio === semana) seriesNaSemana[v.muscle_group_id] = v.series

  const alterar = (grupo: number, delta: number) => {
    setErro(null)
    setMetas((atual) => {
      const valor = (atual?.[grupo] ?? 0) + delta
      return { ...atual, [grupo]: Math.min(Math.max(valor, 0), Math.max(META_MAXIMA_TELA, atual?.[grupo] ?? 0)) }
    })
  }

  return (
    <View className="flex-1 bg-background dark:bg-background-dark">
      <ScrollView contentContainerStyle={{ padding: 24, gap: 12, paddingBottom: 140 }}>
        <Text className="font-medium text-base text-muted dark:text-muted-dark">
          Defina quantas séries por semana você quer fazer para cada grupo. Iniciantes costumam começar entre 8 e 12.
        </Text>
        {grupos.data?.length ? (
          grupos.data.map((g) => (
            <LinhaMeta key={g.id} grupo={g} meta={metas[g.id] ?? 0} feitas={seriesNaSemana[g.id] ?? 0} onAlterar={(delta) => alterar(g.id, delta)} />
          ))
        ) : (
          <EmptyState icon={Target} title="Nenhum grupo muscular" message="O catálogo ainda não tem grupos musculares cadastrados." />
        )}
      </ScrollView>

      <View className="absolute bottom-0 left-0 right-0 gap-3 border-t border-edge bg-background px-6 pb-8 pt-3 dark:border-edge-dark dark:bg-background-dark">
        {erro && <Text className="text-center font-semibold text-sm text-danger">{erro}</Text>}
        <Button title="Salvar metas" onPress={() => salvar.mutate()} loading={salvar.isPending} />
      </View>
    </View>
  )
}

function LinhaMeta({ grupo, meta, feitas, onAlterar }: { grupo: GrupoMuscular; meta: number; feitas: number; onAlterar: (delta: number) => void }) {
  const progresso = meta > 0 ? Math.min(feitas / meta, 1) : 0
  return (
    <View className="gap-3 rounded-3xl bg-surface p-4 dark:bg-surface-dark">
      <View className="flex-row items-center gap-3">
        <View className="flex-1 gap-1">
          <Text className="font-bold text-lg text-ink dark:text-ink-dark">{grupo.nome}</Text>
          <Text className="font-medium text-sm text-muted dark:text-muted-dark">
            {meta > 0 ? `${feitas} de ${meta} séries nesta semana` : 'Sem meta'}
          </Text>
        </View>
        <BotaoPasso icon="menos" label={`Diminuir meta de ${grupo.nome}`} disabled={meta <= 0} onPress={() => onAlterar(-PASSO)} />
        <Text className="w-8 text-center font-bold text-xl text-ink dark:text-ink-dark">{meta}</Text>
        <BotaoPasso icon="mais" label={`Aumentar meta de ${grupo.nome}`} disabled={meta >= META_MAXIMA_TELA} onPress={() => onAlterar(PASSO)} />
      </View>
      {meta > 0 && (
        <View
          className="h-2 overflow-hidden rounded-full bg-elevated dark:bg-elevated-dark"
          accessibilityRole="progressbar"
          accessibilityValue={{ min: 0, max: meta, now: Math.min(feitas, meta) }}
        >
          <View className={`h-2 rounded-full ${progresso >= 1 ? 'bg-success' : 'bg-primary'}`} style={{ width: `${progresso * 100}%` }} />
        </View>
      )}
    </View>
  )
}

function BotaoPasso({ icon, label, disabled, onPress }: { icon: 'mais' | 'menos'; label: string; disabled: boolean; onPress: () => void }) {
  const Icone = icon === 'mais' ? Plus : Minus
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityLabel={label}
      hitSlop={6}
      className={`h-10 w-10 items-center justify-center rounded-full bg-primary/15 active:opacity-70 ${disabled ? 'opacity-40' : ''}`}
    >
      <Icone size={20} color={colors.primary} />
    </Pressable>
  )
}
