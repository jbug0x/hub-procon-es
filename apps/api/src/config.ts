import { z } from "zod";

const configSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z.string().min(1, "DATABASE_URL não definida"),
  HOST: z.string().default("0.0.0.0"),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
  /** Pasta das imagens (ADR 0008). No servidor, um volume incluído no backup. */
  ASSETS_DIR: z.string().default("./data/assets"),
  /** Build do painel web (`apps/admin/dist`), servido em /painel. Sem build, /painel avisa. */
  ADMIN_DIR: z.string().default("../admin/dist"),
  /**
   * Cookie de sessão só por HTTPS. Ligar ("true") quando o servidor tiver TLS.
   * Em HTTP puro o navegador não mandaria o cookie e ninguém conseguiria entrar.
   */
  COOKIE_SECURE: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
});

export type Config = z.infer<typeof configSchema>;

/** Lê e valida as variáveis de ambiente. Falha logo na partida se faltar algo. */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const parsed = configSchema.safeParse(env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `- ${i.path.join(".")}: ${i.message}`).join("\n");
    throw new Error(`Configuração inválida:\n${issues}`);
  }
  return parsed.data;
}
