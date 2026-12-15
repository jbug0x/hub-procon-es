// Cria um usuário admin no painel: `pnpm --filter @hub/api create-admin <usuario>`.
// A senha é gerada aqui e mostrada UMA vez; troque no primeiro acesso (POST /auth/password).
import { randomBytes } from "node:crypto";

import { usernameSchema } from "@hub/shared";
import { eq } from "drizzle-orm";

import { hashPassword } from "../auth/passwords";
import { createDatabase } from "../db/client";
import { loadLocalEnv, requireEnv } from "../db/env";
import { auditLog, users } from "../db/schema";

const parsed = usernameSchema.safeParse(process.argv[2] ?? "");
if (!parsed.success) {
  console.error("Uso: pnpm --filter @hub/api create-admin <usuario>");
  console.error("Usuário: 3 a 32 letras minúsculas, números, ponto, hífen ou sublinhado.");
  process.exit(1);
}
const username = parsed.data;

loadLocalEnv();
const { db, close } = createDatabase(requireEnv("DATABASE_URL"));
try {
  const [exists] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.username, username));
  if (exists) {
    console.error(`Já existe o usuário "${username}".`);
    process.exitCode = 1;
  } else {
    const password = randomBytes(12).toString("base64url");
    const passwordHash = await hashPassword(password);
    await db.transaction(async (tx) => {
      const [user] = await tx
        .insert(users)
        .values({ username, passwordHash, role: "admin" })
        .returning();
      if (!user) throw new Error("Falha ao criar o usuário.");
      // Sem usuário logado: o próprio admin criado aparece como autor.
      await tx.insert(auditLog).values({
        userId: user.id,
        action: "criar_admin_pelo_terminal",
        entity: "user",
        entityId: user.id,
        after: { username, role: "admin" },
      });
    });
    console.warn(`Admin "${username}" criado.`);
    console.warn(`Senha provisória (aparece só agora): ${password}`);
    console.warn("Troque a senha no primeiro acesso ao painel.");
  }
} finally {
  await close();
}
