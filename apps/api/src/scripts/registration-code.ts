// Gera um código de registro de tablet pelo terminal (enquanto o painel não existe, ou
// se ele estiver fora do ar):
//   pnpm --filter @hub/api registration-code <usuario-admin> "<nome do tablet>"
// O código aparece UMA vez e vale 24 h. Fica na auditoria em nome do admin informado.
import { deviceNameSchema, usernameSchema } from "@hub/shared";
import { and, eq } from "drizzle-orm";

import { createDatabase } from "../db/client";
import { loadLocalEnv, requireEnv } from "../db/env";
import { auditLog, users } from "../db/schema";
import { createRegistrationCode } from "../services/devices";

const username = usernameSchema.safeParse(process.argv[2] ?? "");
const deviceName = deviceNameSchema.safeParse(process.argv[3] ?? "");
if (!username.success || !deviceName.success) {
  console.error('Uso: pnpm --filter @hub/api registration-code <usuario-admin> "<nome do tablet>"');
  process.exit(1);
}

loadLocalEnv();
const { db, close } = createDatabase(requireEnv("DATABASE_URL"));
try {
  const [admin] = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.username, username.data), eq(users.role, "admin"), eq(users.active, true)));
  if (!admin) {
    console.error(`Não há admin ativo chamado "${username.data}". Crie com create-admin.`);
    process.exitCode = 1;
  } else {
    const created = await db.transaction(async (tx) => {
      const result = await createRegistrationCode(tx, {
        deviceName: deviceName.data,
        createdBy: admin.id,
      });
      // O código em si não vai para a auditoria.
      await tx.insert(auditLog).values({
        userId: admin.id,
        action: "gerar_codigo_tablet_pelo_terminal",
        entity: "device_registration_code",
        entityId: result.id,
        after: { deviceName: deviceName.data, expiresAt: result.expiresAt.toISOString() },
      });
      return result;
    });
    console.warn(`Código para "${deviceName.data}": ${created.code}`);
    console.warn(`Vale até ${created.expiresAt.toLocaleString("pt-BR")} e só uma vez.`);
  }
} finally {
  await close();
}
