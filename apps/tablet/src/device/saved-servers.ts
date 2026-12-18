import type { SecretStore } from "./secrets";

/**
 * Registros deste tablet em cada servidor por onde ele já passou (ex.: desenvolvimento e
 * Prodest). Com isso, o modo manutenção volta a um servidor conhecido sem código novo.
 * Ficam no armazenamento seguro, porque cada um tem o token daquele servidor.
 */
export interface SavedServer {
  apiUrl: string;
  deviceId: string;
  deviceName: string;
  token: string;
}

const FIELDS = ["apiUrl", "deviceId", "deviceName", "token"] as const;
const isSavedServer = (v: unknown): v is SavedServer =>
  typeof v === "object" &&
  v !== null &&
  FIELDS.every((f) => typeof (v as Record<string, unknown>)[f] === "string");

/** Mais que isso, o mais antigo sai (o tablet de teste raramente passa de 2 ou 3). */
export const SAVED_SERVERS_MAX = 10;

const KEY = "hub.savedServers";

export async function loadSavedServers(secrets: SecretStore): Promise<SavedServer[]> {
  const raw = await secrets.get(KEY);
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isSavedServer) : [];
  } catch {
    return [];
  }
}

/** Guarda (ou atualiza) o registro de um endereço; o mais recente fica no começo. */
export async function rememberServer(secrets: SecretStore, server: SavedServer): Promise<void> {
  const others = (await loadSavedServers(secrets)).filter(
    (s) => s.apiUrl !== server.apiUrl && s.deviceId !== server.deviceId,
  );
  const list = [server, ...others].slice(0, SAVED_SERVERS_MAX);
  await secrets.set(KEY, JSON.stringify(list));
}

/** Esquece o registro de um endereço (o servidor não reconhece mais este tablet). */
export async function forgetServer(secrets: SecretStore, apiUrl: string): Promise<void> {
  const list = (await loadSavedServers(secrets)).filter((s) => s.apiUrl !== apiUrl);
  await secrets.set(KEY, JSON.stringify(list));
}
