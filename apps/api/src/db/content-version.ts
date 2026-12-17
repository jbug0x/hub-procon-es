import { sql } from "drizzle-orm";

import type { Database } from "./client";
import { contentVersion } from "./schema";

/** Uma transação aberta (`db.transaction(async (tx) => …)`). */
export type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];

/**
 * REGRA: toda alteração que o tablet precisa ver (criar/editar jogo, mudar status,
 * capa, ordem, config; criar/editar/arquivar conteúdo) passa por aqui e grava a
 * `version` recebida na linha alterada. Sem isso a mudança nunca chega ao tablet.
 *
 * Abre a transação, pega a próxima versão e roda `write` com ela. A linha do contador
 * fica travada até o commit, então uma leitura de `/sync/content` nunca vê a versão
 * nova antes dos dados dela (o tablet não pula alterações).
 */
export async function withContentVersion<T>(
  db: Database,
  write: (tx: Transaction, version: number) => Promise<T>,
): Promise<T> {
  return db.transaction(async (tx) => write(tx, await bump(tx)));
}

/**
 * Próxima versão do conteúdo, dentro de uma transação já aberta (ex.: a de `withAudit`).
 * Só dentro de transação: chamado solto, a versão seria publicada antes dos dados.
 */
export async function nextContentVersion(tx: Transaction): Promise<number> {
  return bump(tx);
}

async function bump(tx: Transaction): Promise<number> {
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
export async function currentContentVersion(db: Database | Transaction): Promise<number> {
  const [row] = await db.select({ value: contentVersion.value }).from(contentVersion);
  return row?.value ?? 0;
}
