import { createDatabase } from "../db/client";
import { loadLocalEnv, requireEnv } from "../db/env";

/** Conexão com o banco de testes (criado em global-setup.ts). */
export function createTestDatabase() {
  loadLocalEnv();
  return createDatabase(requireEnv("TEST_DATABASE_URL"));
}
