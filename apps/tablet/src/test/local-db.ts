import { randomUUID } from "node:crypto";
import { DatabaseSync } from "node:sqlite";

import { drizzle } from "drizzle-orm/sqlite-proxy";

import { createStore, migrate, type LocalDb, type Store } from "../db/client";
import * as schema from "../db/schema";

/**
 * Banco local para testes: SQLite do Node (em memória) atrás do driver proxy do Drizzle.
 * Roda as mesmas migrations do app.
 */
export async function createTestStore(): Promise<Store & { sqlite: DatabaseSync }> {
  const sqlite = new DatabaseSync(":memory:");
  const db = drizzle(
    async (query, params, method) => {
      const stmt = sqlite.prepare(query);
      const args = params as (string | number | null)[];
      if (method === "run") {
        stmt.run(...args);
        return { rows: [] };
      }
      stmt.setReturnArrays(true);
      if (method === "get") return { rows: (stmt.get(...args) as unknown as unknown[]) ?? [] };
      return { rows: stmt.all(...args) as unknown as unknown[] };
    },
    { schema },
  ) as unknown as LocalDb;
  const store = createStore(db);
  await migrate(store);
  return Object.assign(store, { sqlite });
}

export const testDeps = () => {
  let t = Date.parse("2026-12-15T12:00:00.000Z");
  return { newId: () => randomUUID(), now: () => new Date((t += 1000)) };
};
