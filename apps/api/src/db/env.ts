import { existsSync } from "node:fs";

/** Carrega apps/api/.env em desenvolvimento, se existir. Em produção as variáveis vêm do ambiente. */
export function loadLocalEnv(): void {
  if (existsSync(".env")) process.loadEnvFile(".env");
}

export function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value)
    throw new Error(`Variável de ambiente ${name} não definida (veja apps/api/.env.example).`);
  return value;
}
