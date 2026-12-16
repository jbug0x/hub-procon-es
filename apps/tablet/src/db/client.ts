import { sql } from "drizzle-orm";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";

import { MIGRATIONS } from "./migrations.generated";
import type * as schema from "./schema";

/**
 * O banco local. No app é o driver síncrono do expo-sqlite; nos testes, o SQLite do
 * Node por trás do driver proxy (assíncrono). O código daqui funciona com os dois.
 */
export type LocalDb = BaseSQLiteDatabase<"sync" | "async", unknown, typeof schema>;

/**
 * Acesso ao banco com gravações em fila. O `db.transaction` do driver do Expo é
 * síncrono: uma gravação com `await` dentro dele escaparia da transação. Por isso as
 * gravações passam por `write`, que abre BEGIN/COMMIT na mão e garante que só uma
 * roda por vez (a sincronização em segundo plano e o fim de uma partida não se misturam).
 */
export interface Store {
  readonly db: LocalDb;
  write<T>(work: (db: LocalDb) => Promise<T>): Promise<T>;
  /**
   * Leitura na mesma fila das gravações. No expo-sqlite a leitura usa a mesma conexão e
   * veria uma gravação pela metade (ex.: hub vazio no meio de um `reset`).
   */
  read<T>(work: (db: LocalDb) => Promise<T>): Promise<T>;
}

export function createStore(db: LocalDb): Store {
  let tail: Promise<unknown> = Promise.resolve();
  return {
    db,
    read(work) {
      const run = tail.then(() => work(db));
      tail = run.catch(() => undefined);
      return run;
    },
    write(work) {
      const run = tail.then(async () => {
        await db.run(sql`begin immediate`);
        try {
          const result = await work(db);
          await db.run(sql`commit`);
          return result;
        } catch (err) {
          await db.run(sql`rollback`);
          throw err;
        }
      });
      // A fila segue mesmo se esta gravação falhar.
      tail = run.catch(() => undefined);
      return run;
    },
  };
}

/** Versão do schema gravada no próprio arquivo do SQLite (`PRAGMA user_version`). */
async function schemaVersion(db: LocalDb): Promise<number> {
  const rows = (await db.all(sql`pragma user_version`)) as unknown[];
  const first = rows[0];
  const value = Array.isArray(first) ? first[0] : Object.values(first as object)[0];
  return Number(value ?? 0);
}

/** Aplica as migrations que faltam, cada uma na sua transação. */
export async function migrate(store: Store): Promise<void> {
  const current = await schemaVersion(store.db);
  if (current > MIGRATIONS.length) {
    throw new Error(
      `Banco local na versão ${current}, mais nova que este app (${MIGRATIONS.length}).`,
    );
  }
  for (let i = current; i < MIGRATIONS.length; i++) {
    const migration = MIGRATIONS[i];
    if (!migration) break;
    await store.write(async (db) => {
      for (const statement of migration.statements) await db.run(sql.raw(statement));
      await db.run(sql.raw(`pragma user_version = ${i + 1}`));
    });
  }
}
