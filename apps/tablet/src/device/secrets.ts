/**
 * Armazenamento seguro (expo-secure-store, cifrado pelo Android Keystore).
 * Só o que é segredo vai aqui: o token do tablet, o hash do PIN e os registros guardados de
 * outros servidores (com os tokens deles). Nunca no SQLite nem em log.
 */
export interface SecretStore {
  get(key: SecretKey): Promise<string | null>;
  set(key: SecretKey, value: string): Promise<void>;
  delete(key: SecretKey): Promise<void>;
}

export type SecretKey = "hub.deviceToken" | "hub.pinHash" | "hub.savedServers";
