import type { SessionUser } from "@hub/shared";
import { and, eq, ne } from "drizzle-orm";

import { generateToken, sha256 } from "../auth/tokens";
import type { Database } from "../db/client";
import { sessions, users } from "../db/schema";

/** Sessão dura no máximo 12 h e cai depois de 2 h sem uso. */
export const SESSION_MAX_MS = 12 * 60 * 60 * 1000;
export const SESSION_IDLE_MS = 2 * 60 * 60 * 1000;

/** Cria a sessão e devolve o token do cookie. No banco fica só o hash (id da sessão). */
export async function createSession(
  db: Database,
  userId: string,
  now = new Date(),
): Promise<string> {
  const token = generateToken();
  await db.insert(sessions).values({
    id: sha256(token),
    userId,
    createdAt: now,
    lastSeenAt: now,
    expiresAt: new Date(now.getTime() + SESSION_MAX_MS),
  });
  return token;
}

/**
 * Acha o usuário da sessão. Sessão vencida, ociosa ou de usuário desativado é apagada
 * e devolve null (sessões não são dado de jogo: podem ser apagadas de verdade).
 */
export async function findSessionUser(
  db: Database,
  token: string,
  now = new Date(),
): Promise<SessionUser | null> {
  const id = sha256(token);
  const [row] = await db
    .select({
      expiresAt: sessions.expiresAt,
      lastSeenAt: sessions.lastSeenAt,
      user: { id: users.id, username: users.username, role: users.role, active: users.active },
    })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(eq(sessions.id, id));
  if (!row) return null;

  const expired =
    row.expiresAt <= now || now.getTime() - row.lastSeenAt.getTime() > SESSION_IDLE_MS;
  if (expired || !row.user.active) {
    await db.delete(sessions).where(eq(sessions.id, id));
    return null;
  }
  await db.update(sessions).set({ lastSeenAt: now }).where(eq(sessions.id, id));
  return { id: row.user.id, username: row.user.username, role: row.user.role };
}

export async function deleteSession(db: Pick<Database, "delete">, token: string): Promise<void> {
  await db.delete(sessions).where(eq(sessions.id, sha256(token)));
}

/** Derruba todas as sessões do usuário (desativado, senha trocada), menos a `keepToken` se dada. */
export async function deleteUserSessions(
  db: Pick<Database, "delete">,
  userId: string,
  keepToken?: string,
): Promise<void> {
  const mine = eq(sessions.userId, userId);
  await db.delete(sessions).where(keepToken ? and(mine, ne(sessions.id, sha256(keepToken))) : mine);
}
