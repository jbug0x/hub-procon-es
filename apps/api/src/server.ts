// Ponto de entrada da API: `pnpm --filter @hub/api dev` (ou `start`).
import { buildApp } from "./app";
import { loadConfig } from "./config";
import { createDatabase } from "./db/client";
import { loadLocalEnv } from "./db/env";

loadLocalEnv();
const config = loadConfig();
const { db, close } = createDatabase(config.DATABASE_URL);
const app = buildApp({ config, db });

const shutdown = async (signal: string) => {
  app.log.info(`${signal} recebido, encerrando`);
  await app.close();
  await close();
  process.exit(0);
};
process.once("SIGINT", () => void shutdown("SIGINT"));
process.once("SIGTERM", () => void shutdown("SIGTERM"));

try {
  await app.listen({ host: config.HOST, port: config.PORT });
} catch (err) {
  app.log.error(err);
  await close();
  process.exit(1);
}
