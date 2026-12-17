// Redefine a senha de um usuário do painel pelo terminal do servidor (ex.: o único admin
// esqueceu a senha): `pnpm --filter @hub/api reset-password <usuario>`.
// A senha nova é gerada aqui e mostrada UMA vez; troque no primeiro acesso. Derruba as
// sessões abertas do usuário e fica na auditoria.
import { randomBytes } from "node:crypto";

import { usernameSchema } from "@hub/shared";
import { eq } from "drizzle-orm";

import { hashPassword } from "../auth/passwords";
import { createDatabase } from "../db/client";
import { loadLocalEnv, requireEnv } from "../db/env";
import { auditLog, users } from "../db/schema";
import { deleteUserSessions } from "../services/sessions";

const parsed = usernameSchema.safeParse(process.argv[2] ?? "");
if (!parsed.success) {
  console.error("Uso: pnpm --filter @hub/api reset-password <usuario>");
  process.exit(1);
}
const username = parsed.data;

loadLocalEnv();
const { db, close } = createDatabase(requireEnv("DATABASE_URL"));
try {
  const [user] = await db
    .select({ id: users.id, active: users.active })
    .from(users)
    .where(eq(users.username, username));
  if (!user) {
    console.error(`Não existe o usuário "${username}".`);
    process.exitCode = 1;
  } else {
    const password = randomBytes(12).toString("base64url");
    const passwordHash = await hashPassword(password);
    await db.transaction(async (tx) => {
      await tx
        .update(users)
        .set({ passwordHash, updatedAt: new Date() })
        .where(eq(users.id, user.id));
      await deleteUserSessions(tx, user.id);
      // Sem usuário logado: o próprio usuário aparece como autor (como no create-admin).
      await tx.insert(auditLog).values({
        userId: user.id,
        action: "redefinir_senha_pelo_terminal",
        entity: "user",
        entityId: user.id,
      });
    });
    console.warn(`Senha de "${username}" redefinida. Sessões abertas foram encerradas.`);
    console.warn(`Senha provisória (aparece só agora): ${password}`);
    console.warn("Troque a senha no primeiro acesso ao painel (Trocar senha).");
    if (!user.active) console.warn("Atenção: esse usuário está desativado e não consegue entrar.");
  }
} finally {
  await close();
}
