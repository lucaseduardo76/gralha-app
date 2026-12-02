import * as SQLite from 'expo-sqlite'

/**
 * Banco local do app (F7), gralhafit.db: a fila de envio (outbox) e o catálogo de exercícios para consulta sem
 * conexão. Aberto uma vez; as tabelas são criadas ou migradas na abertura.
 */
let banco: Promise<SQLite.SQLiteDatabase> | null = null

export function abrirBanco() {
  banco ??= (async () => {
    const db = await SQLite.openDatabaseAsync('gralhafit.db')
    await db.execAsync(`
      create table if not exists outbox (
        id text primary key,
        tipo text not null,
        sessao_id text not null,
        corpo text not null,
        criado_em text not null,
        tentativas integer not null default 0,
        ultimo_erro text
      );
      create table if not exists catalogo (
        id text primary key,
        nome text not null,
        ativo integer not null,
        json text not null
      );
      create table if not exists meta (
        chave text primary key,
        valor text not null
      );`)
    // perfil_id veio depois: bancos criados antes ganham a coluna (registros antigos ficam com null).
    const colunas = await db.getAllAsync<{ name: string }>('pragma table_info(outbox)')
    if (!colunas.some((c) => c.name === 'perfil_id')) await db.execAsync('alter table outbox add column perfil_id text')
    return db
  })()
  return banco
}
