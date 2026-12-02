import { onlineManager } from '@tanstack/react-query'
import { api } from './api'
import { abrirBanco } from './banco'
import { filtrarCatalogo, type FiltroCatalogo } from './catalogo'
import type { Exercicio } from '../types/domain'

/**
 * Catálogo de exercícios guardado no aparelho (F7), para consultar sem conexão: lista, busca, detalhe e os nomes dos
 * substitutos. Baixado de GET /exercicios/catalogo (todos, inclusive os desativados) só quando muda: o ETag da última
 * versão vai no If-None-Match e o servidor responde 304 sem corpo se nada mudou.
 */

const CHAVE_ETAG = 'catalogo_etag'

let baixando: Promise<void> | null = null

/** Baixa o catálogo se mudou. Sem conexão (ou sem login) não faz nada; falhas ficam para a próxima vez. */
export function baixarCatalogo(): Promise<void> {
  if (!onlineManager.isOnline()) return Promise.resolve()
  baixando ??= (async () => {
    try {
      const db = await abrirBanco()
      const etag = (await db.getFirstAsync<{ valor: string }>('select valor from meta where chave = ?', CHAVE_ETAG))?.valor
      const r = await api.get<Exercicio[]>('/exercicios/catalogo', {
        headers: etag ? { 'If-None-Match': etag } : undefined,
        validateStatus: (s) => s === 200 || s === 304,
      })
      if (r.status === 304) return
      await db.withTransactionAsync(async () => {
        await db.runAsync('delete from catalogo')
        for (const e of r.data) await db.runAsync('insert into catalogo (id, nome, ativo, json) values (?, ?, ?, ?)', e.id, e.nome, e.ativo === false ? 0 : 1, JSON.stringify(e))
        const novo = r.headers.etag as string | undefined
        if (novo) await db.runAsync('insert or replace into meta (chave, valor) values (?, ?)', CHAVE_ETAG, novo)
      })
    } catch {
      // Sem conexão, sem login ou rota fora do ar: o catálogo antigo continua valendo.
    } finally {
      baixando = null
    }
  })()
  return baixando
}

async function todos(): Promise<Exercicio[]> {
  const linhas = await (await abrirBanco()).getAllAsync<{ json: string }>('select json from catalogo')
  return linhas.map((l) => JSON.parse(l.json) as Exercicio)
}

/** Mesma lista do GET /exercicios, a partir do aparelho. */
export async function buscarNoCatalogoLocal(filtro: FiltroCatalogo): Promise<Exercicio[]> {
  return filtrarCatalogo(await todos(), filtro)
}

/** Um exercício pelo id (inclusive desativado), ou null se o catálogo ainda não foi baixado. */
export async function exercicioLocal(id: string): Promise<Exercicio | null> {
  const linha = await (await abrirBanco()).getFirstAsync<{ json: string }>('select json from catalogo where id = ?', id)
  return linha ? (JSON.parse(linha.json) as Exercicio) : null
}

/** Vários exercícios pelos ids, na ordem pedida (ids que não estão no catálogo ficam de fora). */
export async function exerciciosLocais(ids: string[]): Promise<Exercicio[]> {
  if (!ids.length) return []
  const porId = new Map((await todos()).map((e) => [e.id, e]))
  return ids.map((id) => porId.get(id)).filter((e): e is Exercicio => !!e)
}

/** Ao sair da conta: o catálogo é público, mas o ETag e o conteúdo são baixados de novo pela próxima conta. */
export async function limparCatalogoLocal() {
  const db = await abrirBanco()
  await db.execAsync("delete from catalogo; delete from meta where chave = 'catalogo_etag';")
}

/** Gatilhos: ao voltar a conexão (o AuthContext também baixa ao entrar). */
export function ligarCatalogo() {
  onlineManager.subscribe((online) => {
    if (online) void baixarCatalogo()
  })
}
