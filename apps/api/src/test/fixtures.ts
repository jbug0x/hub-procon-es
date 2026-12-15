import { randomUUID } from "node:crypto";

import type { Database } from "../db/client";
import { users } from "../db/schema";

/** Cria um usuário do painel direto no banco (para testes). */
export async function insertUser(db: Database, role: "admin" | "editor" | "viewer" = "admin") {
  const [user] = await db
    .insert(users)
    .values({ username: `t-${randomUUID().slice(0, 8)}`, passwordHash: "nao-usado", role })
    .returning();
  if (!user) throw new Error("falha ao criar usuário de teste");
  return user;
}
