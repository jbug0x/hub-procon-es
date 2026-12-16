/**
 * PIN que libera a saída do quiosque (ADR 0009). Definido no registro de cada tablet.
 * Só o hash (com sal) fica guardado, e no armazenamento seguro do Android.
 */
export const PIN_MIN = 4;
export const PIN_MAX = 8;
const PIN_PATTERN = new RegExp(`^\\d{${PIN_MIN},${PIN_MAX}}$`);

export interface PinCrypto {
  sha256Hex: (text: string) => Promise<string>;
  randomHex: (bytes: number) => string;
}

export function isValidPin(pin: string): boolean {
  return PIN_PATTERN.test(pin);
}

/** Muitas rodadas de SHA-256 para encarecer tentativa por força bruta se o hash vazar. */
const ROUNDS = 2000;

async function derive(pin: string, salt: string, crypto: PinCrypto): Promise<string> {
  let value = `${salt}:${pin}`;
  for (let i = 0; i < ROUNDS; i++) value = await crypto.sha256Hex(`${salt}:${value}`);
  return value;
}

/** Formato guardado: `v1:<sal>:<hash>`. */
export async function hashPin(pin: string, crypto: PinCrypto): Promise<string> {
  const salt = crypto.randomHex(16);
  return `v1:${salt}:${await derive(pin, salt, crypto)}`;
}

export async function verifyPin(pin: string, stored: string, crypto: PinCrypto): Promise<boolean> {
  const [version, salt, hash] = stored.split(":");
  if (version !== "v1" || !salt || !hash || !isValidPin(pin)) return false;
  const candidate = await derive(pin, salt, crypto);
  // Comparação sem atalho (o tempo não revela quantos caracteres bateram).
  let diff = candidate.length ^ hash.length;
  for (let i = 0; i < Math.min(candidate.length, hash.length); i++) {
    diff |= candidate.charCodeAt(i) ^ hash.charCodeAt(i);
  }
  return diff === 0;
}
