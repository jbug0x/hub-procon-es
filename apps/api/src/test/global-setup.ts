// Recria o banco de testes e aplica as migrations antes da suíte.
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";

import { createDatabase } from "../db/client";
import { loadLocalEnv, requireEnv } from "../db/env";

export default async function setup(): Promise<void> {
  loadLocalEnv();
  const url = new URL(requireEnv("TEST_DATABASE_URL"));
  const name = url.pathname.slice(1);
  // Trava de segurança: nunca apagar um banco que não seja de teste.
  if (!/^[a-z0-9_]+_test$/.test(name))
    throw new Error(`TEST_DATABASE_URL precisa apontar para um banco *_test (veio "${name}").`);

  const admin = new URL(url);
  admin.pathname = "/postgres";
  const client = new pg.Client({ connectionString: admin.toString() });
  await client.connect();
  try {
    await client.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
    await client.query(`CREATE DATABASE "${name}"`);
  } finally {
    await client.end();
  }

  const { db, close } = createDatabase(url.toString());
  try {
    await migrate(db, { migrationsFolder: "drizzle" });
  } finally {
    await close();
  }
}
