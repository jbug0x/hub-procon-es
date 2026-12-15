import { desc, lt, sql } from "drizzle-orm";

import type { Store } from "./client";
import { syncLog } from "./schema";

const KEEP = 500;

/**
 * Log local da sincronização (que falha em silêncio na tela). Nunca grave token,
 * endereço com credencial nem resposta inteira da API: só o que ajuda a diagnosticar.
 */
export async function logSync(
  store: Store,
  level: "info" | "warn" | "error",
  message: string,
  now: Date,
): Promise<void> {
  await store.write(async (db) => {
    await db
      .insert(syncLog)
      .values({ at: now.toISOString(), level, message: message.slice(0, 500) });
    const [cut] = await db
      .select({ id: syncLog.id })
      .from(syncLog)
      .orderBy(desc(syncLog.id))
      .limit(1)
      .offset(KEEP);
    if (cut) await db.delete(syncLog).where(lt(syncLog.id, sql`${cut.id} + 1`));
  });
}
