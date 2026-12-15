// Aplica as migrations pendentes: `pnpm --filter @hub/api db:migrate`.
import { migrate } from "drizzle-orm/node-postgres/migrator";

import { createDatabase } from "./client";
import { loadLocalEnv, requireEnv } from "./env";

loadLocalEnv();
const url = process.env.MIGRATE_DATABASE_URL ?? requireEnv("DATABASE_URL");
const { db, close } = createDatabase(url);
try {
  await migrate(db, { migrationsFolder: "drizzle" });
  console.warn("Migrations aplicadas.");
} finally {
  await close();
}
