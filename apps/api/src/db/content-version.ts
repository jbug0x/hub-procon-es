import { sql } from "drizzle-orm";

import type { Database } from "./client";
import { contentVersion } from "./schema";

type Executor = Pick<Database, "insert" | "select">;

/**
 * Pega a próxima versão do conteúdo. Chamar DENTRO da transação que altera o jogo ou
 * o conteúdo: a linha fica travada até o commit, então as versões saem em ordem.
 */
export async function nextContentVersion(tx: Executor): Promise<number> {
  const [row] = await tx
    .insert(contentVersion)
    .values({ id: 1, value: 1 })
    .onConflictDoUpdate({
      target: contentVersion.id,
      set: { value: sql`${contentVersion.value} + 1` },
    })
    .returning({ value: contentVersion.value });
  if (!row) throw new Error("Falha ao incrementar a versão do conteúdo.");
  return row.value;
}

/** Versão atual (0 se nada foi publicado ainda). */
export async function currentContentVersion(db: Executor): Promise<number> {
  const [row] = await db.select({ value: contentVersion.value }).from(contentVersion);
  return row?.value ?? 0;
}
