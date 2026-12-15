import { drizzle } from "drizzle-orm/expo-sqlite";
import { openDatabaseSync } from "expo-sqlite";

import { createStore, migrate, type Store } from "./client";
import * as schema from "./schema";

/** Abre (ou cria) o banco do app e aplica as migrations. Só no app, não nos testes. */
export async function openLocalStore(): Promise<Store> {
  const sqlite = openDatabaseSync("hub.db");
  sqlite.execSync("pragma journal_mode = wal; pragma foreign_keys = on;");
  const store = createStore(drizzle(sqlite, { schema }));
  await migrate(store);
  return store;
}
