/**
 * Armazenamento seguro (expo-secure-store, cifrado pelo Android Keystore).
 * Só o que é segredo vai aqui: o token do tablet e o hash do PIN. Nunca no SQLite nem em log.
 */
export interface SecretStore {
  get(key: SecretKey): Promise<string | null>;
  set(key: SecretKey, value: string): Promise<void>;
  delete(key: SecretKey): Promise<void>;
}

export type SecretKey = "hub.deviceToken" | "hub.pinHash";
