import { createHash, randomBytes, randomInt } from "node:crypto";

import { REGISTRATION_CODE_ALPHABET, REGISTRATION_CODE_LENGTH } from "@hub/shared";

/** Token aleatório de 256 bits (tablet e sessão do painel). Só o hash vai para o banco. */
export function generateToken(): string {
  return randomBytes(32).toString("base64url");
}

/**
 * SHA-256 em hex. Basta para tokens aleatórios longos (não são senhas: não dá para
 * adivinhar por força bruta). Senhas de usuário usam argon2.
 */
export function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

/** Código de registro de 8 caracteres, sem letras ambíguas (O/0, I/1). */
export function generateRegistrationCode(): string {
  let code = "";
  for (let i = 0; i < REGISTRATION_CODE_LENGTH; i++) {
    code += REGISTRATION_CODE_ALPHABET[randomInt(REGISTRATION_CODE_ALPHABET.length)];
  }
  return code;
}
