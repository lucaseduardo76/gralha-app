import { useQuery } from '@tanstack/react-query'
import { CalendarDays, ChevronRight, Moon, Repeat, SearchX, ShieldAlert, Sparkles } from 'lucide-react-native'
import { useState, type ReactNode } from 'react'
import { FlatList, Pressable, Text, View } from 'react-native'
import { getSubstitutosNaSessao } from '../api/sessoes'
import { exerciciosLocais } from '../lib/catalogoLocal'
import { getSubstitutosDaPrescricao } from '../api/treinos'
import { toApiError } from '../lib/api'
import { diasSemanaTexto, resumoAlvos } from '../lib/format'
import { avisoRegiaoLesionada, ehFortalecimento, regioesLesionadasUsadas } from '../lib/lesoes'
import { listaDeMotivos, reducaoVolume } from '../lib/volume'
import { colors } from '../lib/theme'
import { REGIAO_LABEL, type Exercicio, type OrigemPlano } from '../types/domain'
import type { TreinoItem, TreinoResumo } from '../types/treinos'
import { ExercicioMidia, miniaturaExercicio } from './ExercicioMidia'
import { useFasesLesoes } from '../hooks/useFasesLesoes'
import { Button, EmptyState, ErrorState, Loading } from './ui'
import { BottomSheet } from './ui/BottomSheet'

/** Selo "Manual" / "IA" dos cartões e do detalhe. */
export function BadgeOrigem({ origem }: { origem: OrigemPlano }) {
  const ia = origem === 'gerado_automatico'
  return (
    <View className={`flex-row items-center gap-1 self-start rounded-full px-3 py-1 ${ia ? 'bg-primary' : 'bg-primary/15'}`}>
      {ia && <Sparkles size={12} color="#fff" />}
      <Text className={`font-bold text-xs ${ia ? 'text-white' : 'text-primary'}`}>{ia ? 'Gerado por IA' : 'Manual'}</Text>
    </View>
  )
}

/** Cartão da lista de treinos (Meus / IA): mesmo componente, a origem só muda o selo. */
export function TreinoCard({ treino, onPress, destaque }: { treino: TreinoResumo; onPress: () => void; destaque?: string }) {
  return (
    <Pressable onPress={onPress} className="gap-3 rounded-3xl bg-surface p-5 active:opacity-80 dark:bg-surface-dark">
      <View className="flex-row items-start justify-between gap-3">
        <View className="flex-1 gap-1">
          <Text className="font-bold text-xl text-ink dark:text-ink-dark" numberOfLines={2}>
            {treino.nome}
          </Text>
          <Text className="font-medium text-sm text-muted dark:text-muted-dark" numberOfLines={1}>
            {treino.grupos_musculares.join(' · ') || 'Sem exercícios ainda'}
          </Text>
        </View>
        <ChevronRight size={22} color={colors.primary} />
      </View>
      <View className="flex-row flex-wrap items-center gap-2">
        <BadgeOrigem origem={treino.origem} />
        {destaque && (
          <View className="rounded-full bg-success/20 px-3 py-1">
            <Text className="font-bold text-xs text-success">{destaque}</Text>
          </View>
        )}
        <View className="flex-row items-center gap-1">
          <CalendarDays size={14} color={colors.primary} />
          <Text className="font-semibold text-xs text-muted dark:text-muted-dark">{diasSemanaTexto(treino.dias_semana)}</Text>
        </View>
        <Text className="font-semibold text-xs text-muted dark:text-muted-dark">· {treino.quantidade_exercicios} exercícios</Text>
      </View>
    </Pressable>
  )
}

/** Linha de exercício no formato "Workout Activity" do kit: miniatura, nome e alvos. */
export function ItemTreinoLinha({ item, posicao, direita, onPress }: { item: TreinoItem; posicao: number; direita?: ReactNode; onPress?: () => void }) {
  const thumb = miniaturaExercicio(item.exercicio)
  const fases = useFasesLesoes()
  const fortalecimento = ehFortalecimento(item.exercicio.papeis_lesao, new Set((fases.data ?? []).map((f) => f.regiao_corpo)))
  return (
    <Pressable onPress={onPress} disabled={!onPress} className="flex-row items-center gap-4 rounded-3xl bg-surface p-3 active:opacity-80 dark:bg-surface-dark">
      <ExercicioMidia uri={thumb} tamanho={64} raio={16} />
      <View className="flex-1 gap-1">
        {fortalecimento && (
          <View className="self-start rounded-full bg-success/20 px-2 py-0.5">
            <Text className="font-bold text-xs text-success">Fortalecimento</Text>
          </View>
        )}
        <Text className="font-bold text-base text-ink dark:text-ink-dark" numberOfLines={2}>
          {posicao}. {item.exercicio.nome}
        </Text>
        <Text className="font-medium text-sm text-muted dark:text-muted-dark">{resumoAlvos(item)}</Text>
        {!item.exercicio_ativo && <Text className="font-semibold text-xs text-warning">Exercício desativado do catálogo</Text>}
      </View>
      {direita}
    </Pressable>
  )
}

/** Confirmação no estilo da folha inferior do kit ("Logout" / "Remove from Bookmark"). */
export function ConfirmSheet({
  visible,
  title,
  message,
  confirmLabel,
  onConfirm,
  onClose,
  loading,
  danger,
  cancelLabel = 'Cancelar',
  onCancel,
}: {
  visible: boolean
  title: string
  message: string
  confirmLabel: string
  onConfirm: () => void
  onClose: () => void
  loading?: boolean
  danger?: boolean
  /** Botão da esquerda; por padrão "Cancelar", que só fecha. */
  cancelLabel?: string
  onCancel?: () => void
}) {
  return (
    <BottomSheet visible={visible} onClose={onClose} title={title} titleClassName={danger ? 'text-danger' : 'text-ink dark:text-ink-dark'}>
      <Text className="text-center font-semibold text-base text-ink dark:text-ink-dark">{message}</Text>
      <View className="flex-row gap-3">
        <View className="flex-1">
          <Button title={cancelLabel} variant="secondary" onPress={onCancel ?? onClose} disabled={loading} />
        </View>
        <View className="flex-1">
          <Button title={confirmLabel} variant={danger ? 'danger' : 'primary'} onPress={onConfirm} loading={loading} />
        </View>
      </View>
    </BottomSheet>
  )
}

/**
 * RD09: avisa que a IA reduziu as séries pelos fatores de recuperação do questionário. Não aparece quando o plano
 * não tem fator (gerado antes da regra) ou quando o fator não reduz nada.
 */
export function MotivoVolume({ fator, motivos }: { fator: number | null; motivos: string[] }) {
  const reducao = reducaoVolume(fator)
  if (reducao == null) return null
  return (
    <View className="flex-row gap-3 rounded-3xl bg-primary/10 p-4">
      <Moon size={22} color={colors.primary} />
      <View className="flex-1 gap-1">
        <Text className="font-bold text-base text-ink dark:text-ink-dark">Volume reduzido em {reducao}%</Text>
        <Text className="font-medium text-sm text-muted dark:text-muted-dark">
          {motivos.length ? `Para respeitar a sua recuperação: ${listaDeMotivos(motivos)}. ` : ''}Isso muda quando você atualizar suas respostas.
        </Text>
      </View>
    </View>
  )
}

/** Botão redondo de "trocar exercício", na direita da ItemTreinoLinha. */
export function BotaoTrocar({ nome, onPress }: { nome: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityLabel={`Trocar ${nome}`}
      hitSlop={8}
      className="h-10 w-10 items-center justify-center rounded-full bg-primary/15 active:opacity-70"
    >
      <Repeat size={20} color={colors.primary} />
    </Pressable>
  )
}

/** De onde vem a troca: um item do treino ou um exercício da sessão em andamento. */
export type ContextoTroca =
  | { tipo: 'prescricao'; prescricaoId: string }
  | { tipo: 'sessao'; sessaoId: string; exercicioId: string }
  /** F7: sem conexão, os ids já filtrados da lista pré-calculada; os dados vêm do catálogo do aparelho. */
  | { tipo: 'local'; ids: string[] }

/**
 * Folha para trocar um exercício por um substituto (RF09, RF14). A lista vem do planejamento do dia: mesma modalidade,
 * só grupos que o dia já treina, respeitando lesões e equipamentos. Só lista e devolve a escolha: quem abre decide o
 * que fazer com ela. `contexto` nulo fecha a folha.
 */
export function TrocarExercicioSheet({
  contexto,
  onEscolher,
  onFechar,
  salvando,
  erro,
}: {
  contexto: ContextoTroca | null
  onEscolher: (exercicio: Exercicio) => void
  onFechar: () => void
  salvando?: boolean
  erro?: string | null
}) {
  const substitutos = useQuery({
    queryKey:
      contexto?.tipo === 'local'
        ? ['substitutos', 'local', ...contexto.ids]
        : contexto?.tipo === 'sessao'
          ? ['substitutos', 'sessao', contexto.sessaoId, contexto.exercicioId]
          : ['substitutos', 'prescricao', contexto?.prescricaoId],
    queryFn: () => {
      const c = contexto!
      if (c.tipo === 'local') return exerciciosLocais(c.ids)
      return c.tipo === 'sessao' ? getSubstitutosNaSessao(c.sessaoId, c.exercicioId) : getSubstitutosDaPrescricao(c.prescricaoId)
    },
    enabled: !!contexto,
    // A lista local não depende de conexão.
    networkMode: contexto?.tipo === 'local' ? 'always' : 'online',
  })
  // Decisão do Luís: ao escolher um substituto que usa uma região com lesão ativa, avisar antes de trocar.
  const fases = useFasesLesoes()
  const ativas = new Set((fases.data ?? []).map((f) => f.regiao_corpo))
  const [confirmar, setConfirmar] = useState<Exercicio | null>(null)
  const escolher = (e: Exercicio) => (regioesLesionadasUsadas(e.papeis_lesao, ativas).length ? setConfirmar(e) : onEscolher(e))
  const fechar = () => {
    setConfirmar(null)
    onFechar()
  }

  return (
    <BottomSheet visible={!!contexto} onClose={fechar} title="Trocar exercício">
      {confirmar && !salvando ? (
        <View className="gap-4">
          <View className="flex-row gap-3 rounded-2xl bg-warning/15 p-4">
            <ShieldAlert size={22} color={colors.warning} />
            <View className="flex-1 gap-1">
              <Text className="font-bold text-base text-ink dark:text-ink-dark">{confirmar.nome}</Text>
              <Text className="font-medium text-sm text-ink dark:text-ink-dark">{avisoRegiaoLesionada(regioesLesionadasUsadas(confirmar.papeis_lesao, ativas))}</Text>
            </View>
          </View>
          <View className="flex-row gap-3">
            <View className="flex-1">
              <Button title="Escolher outro" variant="secondary" onPress={() => setConfirmar(null)} />
            </View>
            <View className="flex-1">
              <Button
                title="Trocar mesmo assim"
                onPress={() => {
                  setConfirmar(null)
                  onEscolher(confirmar)
                }}
              />
            </View>
          </View>
        </View>
      ) : substitutos.isLoading || salvando ? (
        <View className="h-40">
          <Loading />
        </View>
      ) : substitutos.isError ? (
        <ErrorState message={toApiError(substitutos.error).message} onRetry={() => substitutos.refetch()} />
      ) : !substitutos.data?.length ? (
        <EmptyState icon={SearchX} title="Nenhum substituto" message="Nenhum substituto compatível com os seus equipamentos e lesões." />
      ) : (
        <FlatList
          data={substitutos.data}
          keyExtractor={(e) => e.id}
          style={{ maxHeight: 420 }}
          contentContainerStyle={{ gap: 10 }}
          initialNumToRender={8}
          maxToRenderPerBatch={8}
          windowSize={5}
          renderItem={({ item: e }) => (
            <Pressable
              onPress={() => escolher(e)}
              className="flex-row items-center gap-3 rounded-2xl bg-surface p-2 active:opacity-80 dark:bg-background-dark"
            >
              <ExercicioMidia uri={miniaturaExercicio(e)} tamanho={56} raio={12} iconeSize={22} />
              <View className="flex-1">
                <Text className="font-bold text-base text-ink dark:text-ink-dark" numberOfLines={2}>
                  {e.nome}
                </Text>
                <Text className="font-medium text-xs text-muted dark:text-muted-dark" numberOfLines={1}>
                  {e.grupos_musculares.map((g) => g.nome).join(' · ')}
                </Text>
                {regioesLesionadasUsadas(e.papeis_lesao, ativas).length > 0 && (
                  <Text className="font-semibold text-xs text-warning" numberOfLines={1}>
                    Usa {regioesLesionadasUsadas(e.papeis_lesao, ativas).map((r) => REGIAO_LABEL[r].toLowerCase()).join(' e ')}
                  </Text>
                )}
              </View>
            </Pressable>
          )}
        />
      )}
      {erro && <Text className="text-center font-semibold text-sm text-danger">{erro}</Text>}
    </BottomSheet>
  )
}
