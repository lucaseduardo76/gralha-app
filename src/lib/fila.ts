import { onlineManager } from '@tanstack/react-query'
import * as SQLite from 'expo-sqlite'
import { useSyncExternalStore } from 'react'
import { api, toApiError } from './api'
import { classificarErro, enfileirar, processarFila, type ItemFila, type NovaAcao, type RepositorioFila, type ResultadoEnvio, type TipoAcao } from './outbox'

/**
 * Lado do aparelho da fila de envio (F7): armazenamento em SQLite, envio de cada tipo de ação para o backend e os
 * gatilhos de sincronização. A lógica (ordem, compactação, bloqueio por sessão) fica em outbox.ts.
 */

let banco: Promise<SQLite.SQLiteDatabase> | null = null

function abrirBanco() {
  banco ??= (async () => {
    const db = await SQLite.openDatabaseAsync('gralhafit.db')
    await db.execAsync(`create table if not exists outbox (
      id text primary key,
      tipo text not null,
      sessao_id text not null,
      corpo text not null,
      criado_em text not null,
      tentativas integer not null default 0,
      ultimo_erro text
    );`)
    // perfil_id veio depois: bancos criados antes ganham a coluna (registros antigos ficam com null).
    const colunas = await db.getAllAsync<{ name: string }>('pragma table_info(outbox)')
    if (!colunas.some((c) => c.name === 'perfil_id')) await db.execAsync('alter table outbox add column perfil_id text')
    return db
  })()
  return banco
}

const repo: RepositorioFila = {
  async listar() {
    return (await abrirBanco()).getAllAsync<ItemFila>('select * from outbox order by criado_em, id')
  },
  async inserir(i) {
    await (await abrirBanco()).runAsync(
      'insert into outbox (id, tipo, sessao_id, perfil_id, corpo, criado_em, tentativas, ultimo_erro) values (?, ?, ?, ?, ?, ?, ?, ?)',
      i.id, i.tipo, i.sessao_id, i.perfil_id, i.corpo, i.criado_em, i.tentativas, i.ultimo_erro,
    )
  },
  async remover(id) {
    await (await abrirBanco()).runAsync('delete from outbox where id = ?', id)
  },
  async pendentesDe(sessaoId, tipo) {
    return (await abrirBanco()).getAllAsync<ItemFila>('select * from outbox where sessao_id = ? and tipo = ?', sessaoId, tipo)
  },
  async marcarErro(id, erro, agora) {
    await (await abrirBanco()).runAsync('update outbox set ultimo_erro = ?, tentativas = tentativas + 1, criado_em = ? where id = ?', erro, agora, id)
  },
  async limpar() {
    await (await abrirBanco()).runAsync('delete from outbox')
  },
}

/** Rota e método de cada tipo de ação; o corpo é o guardado na fila. */
const ROTAS: Record<TipoAcao, (sessaoId: string) => { metodo: 'post' | 'put'; url: string }> = {
  iniciar_sessao: () => ({ metodo: 'post', url: '/sessoes' }),
  substituir_exercicio: (id) => ({ metodo: 'post', url: `/sessoes/${id}/substituicoes` }),
  salvar_series: (id) => ({ metodo: 'put', url: `/sessoes/${id}/series` }),
  finalizar_sessao: (id) => ({ metodo: 'post', url: `/sessoes/${id}/finalizar` }),
  descartar_sessao: (id) => ({ metodo: 'post', url: `/sessoes/${id}/descartar` }),
  dor_sessao: (id) => ({ metodo: 'post', url: `/sessoes/${id}/dor` }),
  checkins_lesao: (id) => ({ metodo: 'post', url: `/sessoes/${id}/checkins-lesao` }),
}

async function enviar(item: ItemFila): Promise<ResultadoEnvio> {
  const { metodo, url } = ROTAS[item.tipo](item.sessao_id)
  try {
    await api[metodo](url, JSON.parse(item.corpo))
    return { tipo: 'ok' }
  } catch (e) {
    return classificarErro(item.tipo, toApiError(e))
  }
}

// --- Estado observável (Perfil e telas de sessão) ---

let pendentes: ItemFila[] = []
const ouvintes = new Set<() => void>()
const avisar = () => ouvintes.forEach((o) => o())

async function recarregar() {
  pendentes = await repo.listar()
  avisar()
}

/** Itens na fila, atualizados a cada mudança. */
export function useFila(): ItemFila[] {
  return useSyncExternalStore(
    (o) => {
      ouvintes.add(o)
      return () => ouvintes.delete(o)
    },
    () => pendentes,
  )
}

/** Sessões com algo na fila: as ações seguintes delas também vão pela fila, para manter a ordem. */
export function temPendencias(sessaoId: string): boolean {
  return pendentes.some((i) => i.sessao_id === sessaoId)
}

// --- Operações ---

/** Conta logada (o AuthContext avisa): cada registro guarda a conta, e só os dela são enviados. */
let contaAtual: string | null = null

export function definirContaDaFila(perfilId: string | null) {
  contaAtual = perfilId
  if (perfilId) void sincronizar()
}

export async function adicionarNaFila(acao: Omit<NovaAcao, 'id' | 'criado_em' | 'perfil_id'> & { id: string }) {
  await enfileirar(repo, { ...acao, perfil_id: contaAtual, criado_em: new Date().toISOString() })
  await recarregar()
  void sincronizar()
}

let emAndamento: Promise<void> | null = null
let aoEnviar: (() => void) | null = null

/** Chamado depois de cada sincronização que enviou algo (o App invalida as queries afetadas). */
export function aoSincronizar(callback: () => void) {
  aoEnviar = callback
}

/** Envia a fila; uma sincronização por vez (chamadas durante o envio esperam a mesma). */
export function sincronizar(): Promise<void> {
  if (!onlineManager.isOnline() || !contaAtual) return Promise.resolve()
  emAndamento ??= (async () => {
    try {
      const r = await processarFila(repo, enviar, () => new Date().toISOString(), contaAtual)
      if (r.enviados > 0) aoEnviar?.()
    } finally {
      await recarregar()
      emAndamento = null
    }
  })()
  return emAndamento
}

/** Remove da fila todas as ações de uma sessão (ex.: o usuário desistiu de enviar um treino com erro). */
export async function removerSessaoDaFila(sessaoId: string) {
  for (const i of await repo.listar()) if (i.sessao_id === sessaoId) await repo.remover(i.id)
  await recarregar()
}

/** Ao sair da conta: a fila é da conta que saiu. */
export async function limparFila() {
  await repo.limpar()
  await recarregar()
}

/** Gatilhos: ao abrir o app e sempre que a conexão volta. */
export function ligarFila() {
  void recarregar().then(sincronizar)
  onlineManager.subscribe((online) => {
    if (online) void sincronizar()
  })
}
