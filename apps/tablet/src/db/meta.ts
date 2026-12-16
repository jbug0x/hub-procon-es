import { eq } from "drizzle-orm";

import type { LocalDb } from "./client";
import { meta } from "./schema";

/** Chaves guardadas em `meta`. Nada de token aqui (vai no armazenamento seguro). */
export type MetaKey = "contentVersion" | "apiUrl" | "deviceId" | "deviceName";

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
