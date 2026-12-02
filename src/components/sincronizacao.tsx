import { useMutation } from '@tanstack/react-query'
import { CloudOff, RefreshCw, TriangleAlert } from 'lucide-react-native'
import { useState } from 'react'
import { Text, View } from 'react-native'
import { descartarSessao } from '../api/sessoes'
import { toApiError } from '../lib/api'
import { removerSessaoDaFila, sincronizar, useFila } from '../lib/fila'
import { diaEHora } from '../lib/format'
import { PREFIXO_CONFLITO, sessoesPertoDoPrazo } from '../lib/outbox'
import { useOnline } from '../lib/rede'
import { colors } from '../lib/theme'
import { ConfirmSheet } from './treinos'
import { Button } from './ui'

/**
 * Perfil (F7): situação da fila de envio. "Tudo sincronizado" ou quantos registros esperam conexão, com
 * "Sincronizar agora"; os itens com erro aparecem com a mensagem do backend e uma saída para o usuário.
 */
export function Sincronizacao() {
  const fila = useFila()
  const online = useOnline()
  const [confirmar, setConfirmar] = useState<{ tipo: 'conflito' | 'remover'; sessaoId: string } | null>(null)
  const [erro, setErro] = useState<string | null>(null)

  const agora = useMutation({ mutationFn: sincronizar })
  const resolver = useMutation({
    mutationFn: async (c: { tipo: 'conflito' | 'remover'; sessaoId: string }) => {
      // Conflito: a sessão em andamento no servidor não está neste aparelho; descartá-la libera o envio desta.
      if (c.tipo === 'conflito') await descartarSessao(c.sessaoId)
      else await removerSessaoDaFila(c.sessaoId)
      await sincronizar()
    },
    onSuccess: () => {
      setConfirmar(null)
      setErro(null)
    },
    onError: (e) => {
      setConfirmar(null)
      setErro(toApiError(e).message)
    },
  })

  // Um aviso por sessão com erro (as outras ações dela esperam a primeira).
  const comErro = [...new Map(fila.filter((i) => i.ultimo_erro).map((i) => [i.sessao_id, i])).values()]
  // Depois de 7 dias o servidor recusa o treino: avisa quando faltam 2 dias ou menos.
  const pertoDoPrazo = sessoesPertoDoPrazo(fila, new Date())

  return (
    <View className="gap-3 rounded-3xl bg-surface p-4 dark:bg-surface-dark">
      <View className="flex-row items-center gap-3">
        {fila.length ? <CloudOff size={22} color={colors.warning} /> : <RefreshCw size={22} color={colors.success} />}
        <View className="flex-1">
          <Text className="font-bold text-base text-ink dark:text-ink-dark">Sincronização</Text>
          <Text className="font-medium text-sm text-muted dark:text-muted-dark">
            {fila.length ? `${fila.length} ${fila.length === 1 ? 'registro aguardando' : 'registros aguardando'} conexão` : 'Tudo sincronizado'}
          </Text>
        </View>
      </View>

      {pertoDoPrazo.map((p) => (
        <View key={`prazo-${p.sessao_id}`} className="flex-row gap-2 rounded-2xl bg-danger/15 p-3">
          <TriangleAlert size={18} color={colors.danger} />
          <Text className="flex-1 font-medium text-sm text-ink dark:text-ink-dark">
            {p.limite.getTime() > Date.now()
              ? `Conecte-se até ${diaEHora(p.limite)} para enviar um treino feito sem conexão. Depois disso ele não é mais aceito.`
              : 'Um treino feito sem conexão passou do prazo de 7 dias e não será aceito.'}
          </Text>
        </View>
      ))}

      {comErro.map((i) => {
        const conflito = i.ultimo_erro!.startsWith(PREFIXO_CONFLITO)
        const outra = conflito ? i.ultimo_erro!.slice(PREFIXO_CONFLITO.length) : null
        return (
          <View key={i.sessao_id} className="gap-2 rounded-2xl bg-warning/15 p-3">
            <View className="flex-row gap-2">
              <TriangleAlert size={18} color={colors.warning} />
              <Text className="flex-1 font-medium text-sm text-ink dark:text-ink-dark">
                {conflito ? 'Há um treino em andamento que não está neste aparelho. Ele impede o envio deste.' : i.ultimo_erro}
              </Text>
            </View>
            {conflito && outra ? (
              <Button title="Descartar o treino em andamento" variant="outline" small disabled={!online} onPress={() => setConfirmar({ tipo: 'conflito', sessaoId: outra })} />
            ) : (
              <Button title="Não enviar este treino" variant="outline" small onPress={() => setConfirmar({ tipo: 'remover', sessaoId: i.sessao_id })} />
            )}
          </View>
        )
      })}

      {erro && <Text className="text-sm text-danger">{erro}</Text>}
      {fila.length > 0 && <Button title="Sincronizar agora" small variant="secondary" disabled={!online} loading={agora.isPending} onPress={() => agora.mutate()} />}

      <ConfirmSheet
        visible={!!confirmar}
        danger
        title={confirmar?.tipo === 'conflito' ? 'Descartar treino' : 'Não enviar'}
        message={
          confirmar?.tipo === 'conflito'
            ? 'O treino em andamento no servidor será descartado: as séries registradas nele se perdem e ele não conta nos resultados. Os treinos deste aparelho serão enviados.'
            : 'Os registros deste treino serão apagados do aparelho e não chegam ao servidor.'
        }
        confirmLabel={confirmar?.tipo === 'conflito' ? 'Descartar' : 'Apagar'}
        loading={resolver.isPending}
        onConfirm={() => confirmar && resolver.mutate(confirmar)}
        onClose={() => setConfirmar(null)}
      />
    </View>
  )
}
