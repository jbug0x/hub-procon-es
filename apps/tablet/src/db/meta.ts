import { eq } from "drizzle-orm";

import type { LocalDb } from "./client";
import { meta } from "./schema";

/** Chaves guardadas em `meta`. Nada de token aqui (vai no armazenamento seguro). */
export type MetaKey = "contentVersion" | "apiUrl" | "deviceId" | "deviceName" | "serverEpoch";

export async function getMeta(db: LocalDb, key: MetaKey): Promise<string | null> {
  const [row] = await db.select({ value: meta.value }).from(meta).where(eq(meta.key, key));
  return row?.value ?? null;
}

export async function setMeta(db: LocalDb, key: MetaKey, value: string): Promise<void> {
  await db
    .insert(meta)
    .values({ key, value })
    .onConflictDoUpdate({ target: meta.key, set: { value } });
}

export async function contentVersion(db: LocalDb): Promise<number> {
  return Number((await getMeta(db, "contentVersion")) ?? 0);
}

/**
 * Contador de trocas de servidor. `switchServer` soma 1 na mesma transação que limpa o
 * banco; a sincronização lê no começo da rodada e não grava nada se mudou no meio
 * (uma rodada do servidor antigo não pode trazer de volta o conteúdo dele).
 */
export async function serverEpoch(db: LocalDb): Promise<number> {
  return Number((await getMeta(db, "serverEpoch")) ?? 0);
}

export class ServerChangedError extends Error {
  constructor() {
    super("servidor trocado durante a sincronização");
  }
}

/** Dentro de um `store.write`: desiste (rollback) se o servidor foi trocado depois de `epoch`. */
export async function assertServerEpoch(db: LocalDb, epoch: number | undefined): Promise<void> {
  if (epoch !== undefined && (await serverEpoch(db)) !== epoch) throw new ServerChangedError();
}
