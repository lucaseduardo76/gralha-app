import './global.css'
// Import por peso: o índice do pacote carregaria os 18 arquivos da família no bundle.
import { Urbanist_400Regular } from '@expo-google-fonts/urbanist/400Regular'
import { Urbanist_500Medium } from '@expo-google-fonts/urbanist/500Medium'
import { Urbanist_600SemiBold } from '@expo-google-fonts/urbanist/600SemiBold'
import { Urbanist_700Bold } from '@expo-google-fonts/urbanist/700Bold'
import { useFonts } from 'expo-font'
import { useEffect, useState } from 'react'
import { DarkTheme, DefaultTheme, NavigationContainer } from '@react-navigation/native'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister'
import { QueryClient } from '@tanstack/react-query'
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client'
import { StatusBar } from 'expo-status-bar'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { KeyboardProvider } from 'react-native-keyboard-controller'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { AtualizacaoObrigatoria } from './src/components/AtualizacaoObrigatoria'
import { AuthProvider } from './src/context/AuthContext'
import { ThemeProvider, useTheme } from './src/context/ThemeContext'
import { loadApiUrl } from './src/lib/env'
import { CHAVE_CACHE, devePersistir, IDADE_MAXIMA_CACHE_MS } from './src/lib/offline'
import { ligarCatalogo } from './src/lib/catalogoLocal'
import { aoSincronizar, ligarFila } from './src/lib/fila'
import { ligarEstadoDaRede } from './src/lib/rede'
import { colors } from './src/lib/theme'
import { RootNavigator } from './src/navigation/RootNavigator'

const queryClient = new QueryClient({
  defaultOptions: {
    // Erros 4xx não melhoram tentando de novo; falha de rede tenta 1x. gcTime acompanha a idade do cache salvo: uma
    // query recolhida da memória também sairia do cache persistido (F7).
    queries: { retry: (falhas, erro) => falhas < 1 && !(erro as { status?: number }).status, staleTime: 30_000, gcTime: IDADE_MAXIMA_CACHE_MS },
    // Sem conexão as mutations rodam mesmo assim: as da sessão decidem sozinhas ir pela fila (F7), e as outras mostram
    // o erro de conexão na hora em vez de ficarem pausadas, com o botão girando, até a rede voltar.
    mutations: { networkMode: 'always' },
  },
})

// F7: leitura sem internet. O cache das queries permitidas fica no AsyncStorage por até 7 dias.
const persister = createAsyncStoragePersister({ storage: AsyncStorage, key: CHAVE_CACHE })
const persistOptions = {
  persister,
  maxAge: IDADE_MAXIMA_CACHE_MS,
  dehydrateOptions: {
    shouldDehydrateQuery: (q: { state: { status: string }; queryKey: readonly unknown[] }) => q.state.status === 'success' && devePersistir(q.queryKey),
    // Ações nunca vão para o cache: as de sessão já têm a fila (outbox), e uma ação salva sem a função dela faz a
    // restauração falhar e o TanStack descartar o cache inteiro.
    shouldDehydrateMutation: () => false,
  },
}

ligarEstadoDaRede()
// F7: a fila de envio sincroniza ao abrir o app e quando a conexão volta; o que ela envia muda estas telas.
aoSincronizar(() => {
  for (const queryKey of [['hoje'], ['treinos'], ['treinos-substitutos'], ['treino'], ['semana'], ['recuperacao'], ['metas-volume'], ['perfil-resumo'], ['resultados'], ['lesoes-fases']])
    void queryClient.invalidateQueries({ queryKey })
})
ligarFila()
ligarCatalogo()

function AppContent() {
  const { theme, palette } = useTheme()
  const base = theme === 'dark' ? DarkTheme : DefaultTheme
  return (
    <NavigationContainer
      theme={{ ...base, colors: { ...base.colors, primary: colors.primary, background: palette.background, card: palette.background, text: palette.ink, border: palette.edge } }}
    >
      <AtualizacaoObrigatoria>
        <RootNavigator />
      </AtualizacaoObrigatoria>
      <StatusBar style={theme === 'dark' ? 'light' : 'dark'} />
    </NavigationContainer>
  )
}

export default function App() {
  const [fontesProntas] = useFonts({ Urbanist_400Regular, Urbanist_500Medium, Urbanist_600SemiBold, Urbanist_700Bold })
  // Endereço da API salvo na tela de login: precisa estar carregado antes da primeira requisição.
  const [apiPronta, setApiPronta] = useState(false)
  useEffect(() => {
    loadApiUrl().finally(() => setApiPronta(true))
  }, [])
  if (!fontesProntas || !apiPronta) return null

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <KeyboardProvider>
          <PersistQueryClientProvider client={queryClient} persistOptions={persistOptions}>
            <ThemeProvider>
              <AuthProvider>
                <AppContent />
              </AuthProvider>
            </ThemeProvider>
          </PersistQueryClientProvider>
        </KeyboardProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  )
}
