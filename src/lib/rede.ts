import NetInfo from '@react-native-community/netinfo'
import { onlineManager } from '@tanstack/react-query'
import { useSyncExternalStore } from 'react'

/**
 * Liga o onlineManager do TanStack ao NetInfo: sem conexão, as queries pausam e as telas mostram o cache salvo; ao
 * voltar, elas buscam de novo sozinhas. Chamar uma vez, no início do app.
 */
export function ligarEstadoDaRede() {
  onlineManager.setEventListener((setOnline) =>
    NetInfo.addEventListener((estado) => {
      // isInternetReachable começa null enquanto o Android testa; só conta como offline quando for false.
      setOnline(!!estado.isConnected && estado.isInternetReachable !== false)
    }),
  )
}

/** true com conexão; muda junto com o onlineManager. */
export function useOnline(): boolean {
  return useSyncExternalStore(
    (avisar) => onlineManager.subscribe(avisar),
    () => onlineManager.isOnline(),
  )
}
