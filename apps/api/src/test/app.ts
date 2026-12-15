import { buildApp } from "../app";
import { createTestDatabase } from "./db";

/** App completo ligado ao banco de testes, sem abrir porta (usa `app.inject`). */
export function createTestApp() {
  const { db, close } = createTestDatabase();
  const app = buildApp({ config: { LOG_LEVEL: "silent", NODE_ENV: "test" }, db });
  return {
    app,
    db,
    close: async () => {
      await app.close();
      await close();
    },
  };
}
