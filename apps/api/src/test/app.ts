import { type AppDeps, buildApp } from "../app";
import { TEST_ASSETS_DIR } from "./assets-dir";
import { createTestDatabase } from "./db";

/** App completo ligado ao banco de testes, sem abrir porta (usa `app.inject`). */
export function createTestApp(extra: Partial<AppDeps["config"]> = {}) {
  const { db, close } = createTestDatabase();
  const app = buildApp({
    config: {
      LOG_LEVEL: "silent",
      NODE_ENV: "test",
      ASSETS_DIR: TEST_ASSETS_DIR,
      COOKIE_SECURE: false,
      ...extra,
    },
    db,
  });
  return {
    app,
    db,
    close: async () => {
      await app.close();
      await close();
    },
  };
}
