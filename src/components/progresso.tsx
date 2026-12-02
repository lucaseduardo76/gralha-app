import { ChevronLeft, ChevronRight } from 'lucide-react-native'
import { useState } from 'react'
import { Pressable, Text, View, type LayoutChangeEvent } from 'react-native'
import Body, { type ExtendedBodyPart, type Slug } from 'react-native-body-highlighter'
import Svg, { Circle, G, Line, Polygon, Text as SvgText } from 'react-native-svg'
import { useTheme } from '../context/ThemeContext'
import { DIA_SEMANA_CURTO, diaEHora } from '../lib/format'
import { MUSCULOS_POR_GRUPO, partesDoCorpo, type ValorEixo } from '../lib/progresso'
import { estadoRecuperacao, previsaoFutura } from '../lib/recuperacao'
import { colors } from '../lib/theme'
import type { RecuperacaoGrupo } from '../types/acompanhamento'

/** Partes do desenho que não são grupos do catálogo. */
const PARTES_NEUTRAS: Slug[] = ['head', 'hair', 'neck', 'hands', 'feet', 'knees', 'ankles']

const MES_CURTO = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

/** "30 nov" a partir de AAAA-MM-DD, sem passar por UTC. */
function diaMes(iso: string): string {
  const [, mes, dia] = iso.split('-').map(Number)
  return `${dia} ${MES_CURTO[mes - 1]}`
}

/** "30 nov – 6 dez", com setas para a semana anterior e a seguinte (não passa da semana atual). */
export function SeletorSemana({
  inicio,
  fim,
  atual,
  onAnterior,
  onSeguinte,
}: {
  inicio: string
  fim: string
  atual: boolean
  onAnterior: () => void
  onSeguinte: () => void
}) {
  const { palette } = useTheme()
  return (
    <View className="flex-row items-center justify-between">
      <Pressable onPress={onAnterior} accessibilityLabel="Semana anterior" hitSlop={10} className="h-10 w-10 items-center justify-center rounded-full bg-surface active:opacity-70 dark:bg-surface-dark">
        <ChevronLeft size={22} color={palette.ink} />
      </Pressable>
      <View className="items-center">
        <Text className="font-bold text-lg text-ink dark:text-ink-dark">
          {diaMes(inicio)} – {diaMes(fim)}
        </Text>
        {atual && <Text className="font-semibold text-xs text-primary">Esta semana</Text>}
      </View>
      <Pressable
        onPress={onSeguinte}
        disabled={atual}
        accessibilityLabel="Semana seguinte"
        hitSlop={10}
        className={`h-10 w-10 items-center justify-center rounded-full bg-surface active:opacity-70 dark:bg-surface-dark ${atual ? 'opacity-30' : ''}`}
      >
        <ChevronRight size={22} color={palette.ink} />
      </Pressable>
    </View>
  )
}

/** Os 7 dias da semana: sigla, dia do mês e um círculo preenchido nos dias com treino; hoje ganha contorno. */
export function LinhaDaSemana({ dias, comTreino, hoje }: { dias: string[]; comTreino: Set<string>; hoje: string }) {
  return (
    <View className="flex-row justify-between">
      {dias.map((dia, i) => {
        const treinou = comTreino.has(dia)
        const ehHoje = dia === hoje
        return (
          <View key={dia} className="items-center gap-1.5" accessibilityLabel={`${DIA_SEMANA_CURTO[i + 1]} ${diaMes(dia)}${treinou ? ', com treino' : ''}`}>
            <Text className="font-semibold text-xs text-muted dark:text-muted-dark">{DIA_SEMANA_CURTO[i + 1]}</Text>
            <View
              className={`h-10 w-10 items-center justify-center rounded-full ${treinou ? 'bg-primary' : 'bg-surface dark:bg-surface-dark'} ${ehHoje && !treinou ? 'border-2 border-primary' : ''}`}
            >
              <Text className={`font-bold text-sm ${treinou ? 'text-white' : 'text-ink dark:text-ink-dark'}`}>{Number(dia.slice(8))}</Text>
            </View>
          </View>
        )
      })}
    </View>
  )
}

/**
 * Corpo de frente e de costas pintado pela recuperação de cada grupo (verde, amarelo, vermelho). Tocar num músculo
 * mostra o grupo, o estado e a previsão de recuperação.
 */
export function CorpoRecuperacao({ grupos, feminino }: { grupos: RecuperacaoGrupo[]; feminino: boolean }) {
  const { palette } = useTheme()
  const [largura, setLargura] = useState(0)
  const [selecionado, setSelecionado] = useState<RecuperacaoGrupo | null>(null)
  // Cabeça, cabelo, mãos, pés e articulações vêm com cores próprias no desenho; ficam num cinza translúcido que
  // aparece tanto no cartão claro quanto no escuro.
  const corNeutra = `${palette.muted}66`
  const partes: ExtendedBodyPart[] = [...partesDoCorpo(grupos), ...PARTES_NEUTRAS.map((slug) => ({ slug, color: corNeutra }))]

  const aoTocar = (parte: ExtendedBodyPart) => {
    const grupo = grupos.find((g) => parte.slug && (MUSCULOS_POR_GRUPO[g.nome] ?? []).includes(parte.slug))
    setSelecionado(grupo && grupo !== selecionado ? grupo : null)
  }

  // O desenho tem 200 × 400 na escala 1; cada lado ocupa metade da largura disponível.
  const escala = largura ? Math.min(1, (largura / 2 - 8) / 200) : 0
  const corpo = (side: 'front' | 'back') => (
    <Body
      data={partes}
      side={side}
      gender={feminino ? 'female' : 'male'}
      scale={escala}
      border="none"
      defaultFill={palette.elevated}
      onBodyPartPress={aoTocar}
    />
  )

  const estado = selecionado ? estadoRecuperacao(selecionado.nivel_fadiga) : null
  // Já "Recuperado" (abaixo da faixa de cansaço), a previsão de fadiga zero só confundiria.
  const previsao = selecionado && estado?.rotulo !== 'Recuperado' ? previsaoFutura(selecionado.recuperado_em_estimado) : null

  return (
    <View className="gap-4" onLayout={(e: LayoutChangeEvent) => setLargura(e.nativeEvent.layout.width)}>
      {escala > 0 && (
        <View className="flex-row justify-center">
          {corpo('front')}
          {corpo('back')}
        </View>
      )}
      <View className="flex-row flex-wrap justify-center gap-4">
        {(['Recuperado', 'Em recuperação', 'Cansado'] as const).map((rotulo, i) => (
          <View key={rotulo} className="flex-row items-center gap-1.5">
            <View className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: [colors.success, colors.warning, colors.danger][i] }} />
            <Text className="font-semibold text-xs text-muted dark:text-muted-dark">{rotulo}</Text>
          </View>
        ))}
      </View>
      {selecionado && estado ? (
        <View className="flex-row items-center gap-3 rounded-2xl bg-surface p-4 dark:bg-surface-dark">
          <View className="h-3 w-3 rounded-full" style={{ backgroundColor: estado.cor }} />
          <View className="flex-1">
            <Text className="font-bold text-base text-ink dark:text-ink-dark">
              {selecionado.nome} · {estado.rotulo}
            </Text>
            {previsao && <Text className="font-medium text-sm text-muted dark:text-muted-dark">Recuperado por volta de {diaEHora(previsao)}</Text>}
          </View>
        </View>
      ) : (
        <Text className="text-center font-medium text-sm text-muted dark:text-muted-dark">Toque num músculo para ver os detalhes.</Text>
      )}
    </View>
  )
}

const RAIO_GRADE = [1 / 3, 2 / 3, 1]

/** Radar de séries por região do corpo na semana. A escala vai até a maior região (mínimo 1, para não dividir por 0). */
export function RadarDistribuicao({ valores }: { valores: ValorEixo[] }) {
  const { palette } = useTheme()
  const [largura, setLargura] = useState(0)
  const tamanho = Math.min(largura, 300)
  const centro = tamanho / 2
  // Margem para os rótulos de duas linhas nas pontas.
  const raio = Math.max(0, centro - 48)
  const maximo = Math.max(1, ...valores.map((v) => v.series))
  const angulo = (i: number) => -Math.PI / 2 + (2 * Math.PI * i) / valores.length
  const ponto = (i: number, fracao: number) => ({ x: centro + Math.cos(angulo(i)) * raio * fracao, y: centro + Math.sin(angulo(i)) * raio * fracao })
  const poligono = (fracoes: number[]) => fracoes.map((f, i) => `${ponto(i, f).x},${ponto(i, f).y}`).join(' ')
  const resumo = valores.map((v) => `${v.rotulo} ${v.series}`).join(', ')

  return (
    <View onLayout={(e: LayoutChangeEvent) => setLargura(e.nativeEvent.layout.width)} className="items-center" accessibilityLabel={`Séries por região: ${resumo}`}>
      {tamanho > 0 && (
        <Svg width={tamanho} height={tamanho}>
          {RAIO_GRADE.map((f) => (
            <Polygon key={f} points={poligono(valores.map(() => f))} fill="none" stroke={palette.edge} strokeWidth={1} />
          ))}
          {valores.map((_, i) => (
            <Line key={i} x1={centro} y1={centro} x2={ponto(i, 1).x} y2={ponto(i, 1).y} stroke={palette.edge} strokeWidth={1} />
          ))}
          <Polygon points={poligono(valores.map((v) => v.series / maximo))} fill={colors.primary} fillOpacity={0.3} stroke={colors.primary} strokeWidth={2} />
          {valores.map((v, i) => (v.series > 0 ? <Circle key={`p${i}`} cx={ponto(i, v.series / maximo).x} cy={ponto(i, v.series / maximo).y} r={3.5} fill={colors.primary} /> : null))}
          {valores.map((v, i) => {
            const p = ponto(i, raio ? (raio + 24) / raio : 1)
            return (
              <G key={`r${i}`}>
                <SvgText x={p.x} y={p.y - 2} fontSize={12} fontWeight="bold" fill={palette.ink} textAnchor="middle">
                  {v.rotulo}
                </SvgText>
                <SvgText x={p.x} y={p.y + 12} fontSize={11} fill={palette.muted} textAnchor="middle">
                  {String(v.series)}
                </SvgText>
              </G>
            )
          })}
        </Svg>
      )}
    </View>
  )
}
