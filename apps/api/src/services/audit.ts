import type { Database } from "../db/client";
import { nextContentVersion, type Transaction } from "../db/content-version";
import { auditLog } from "../db/schema";

export interface AuditEntryInput {
  action: string;
  entity: string;
  entityId?: string | null;
  before?: unknown;
  after?: unknown;
}

export type AuditRecorder = (entry: AuditEntryInput) => Promise<void>;

/**
 * Toda escrita feita pelo painel passa por aqui: a alteração e o registro de auditoria
 * ficam na MESMA transação (ou entram os dois, ou nenhum). Se `write` não registrar
 * nada, a transação é desfeita: escrita sem auditoria não passa.
 *
 * Nunca colocar senha, hash de senha, token ou código em `before`/`after`.
 */
export async function withAudit<T>(
  db: Database,
  userId: string,
  write: (tx: Transaction, audit: AuditRecorder) => Promise<T>,
): Promise<T> {
  return db.transaction(async (tx) => {
    let recorded = 0;
    const audit: AuditRecorder = async (entry) => {
      await tx.insert(auditLog).values({
        userId,
        action: entry.action,
        entity: entry.entity,
        entityId: entry.entityId ?? null,
        before: entry.before ?? null,
        after: entry.after ?? null,
      });
      recorded++;
    };
    const result = await write(tx, audit);
    if (recorded === 0) throw new Error("Escrita do painel sem registro de auditoria.");
    return result;
  });
}

/**
 * Escrita do painel que o tablet precisa ver (jogo, conteúdo, capa): auditoria e versão
 * de conteúdo na mesma transação. Grave `version` em cada linha alterada.
 */
export async function withAuditedContent<T>(
  db: Database,
  userId: string,
  write: (tx: Transaction, audit: AuditRecorder, version: number) => Promise<T>,
): Promise<T> {
  return withAudit(db, userId, async (tx, audit) => write(tx, audit, await nextContentVersion(tx)));
}
