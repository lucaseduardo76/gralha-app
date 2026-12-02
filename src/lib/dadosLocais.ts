import AsyncStorage from '@react-native-async-storage/async-storage'
import { limparCatalogoLocal } from './catalogoLocal'
import { limparFila } from './fila'
import { CHAVE_CACHE } from './offline'

/** Sessão em andamento guardada no aparelho (F7), para retomar sem conexão e enquanto estiver na fila. */
export const SESSAO_LOCAL = 'sessao-local'

/** Último nome do usuário, para abrir o app sem conexão com a saudação certa. */
export const NOME_USUARIO = 'usuario-nome'

/**
 * Ao sair da conta (ou excluí-la): os dados guardados no aparelho são da conta que saiu. Apaga a fila de envio, o
 * cache persistido das telas, a sessão local e os rascunhos de séries.
 */
export async function limparDadosLocais() {
  await limparFila()
  await limparCatalogoLocal()
  const chaves = await AsyncStorage.getAllKeys()
  const daConta = chaves.filter((c) => c === CHAVE_CACHE || c === SESSAO_LOCAL || c === NOME_USUARIO || c.startsWith('sessao-rascunho:'))
  await AsyncStorage.multiRemove(daConta)
}
