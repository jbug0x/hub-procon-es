import { hash, verify } from "@node-rs/argon2";

/** Hash argon2id com os parâmetros padrão da biblioteca (recomendação OWASP). */
export function hashPassword(password: string): Promise<string> {
  return hash(password);
}

let dummyHash: Promise<string> | undefined;

/**
 * Confere a senha. Sem hash (usuário inexistente), confere contra um hash falso para
 * gastar o mesmo tempo: assim o login não revela quais usuários existem.
 */
export async function verifyPassword(
  storedHash: string | null,
  password: string,
): Promise<boolean> {
  if (storedHash === null) {
    dummyHash ??= hash("usuario-inexistente");
    await verify(await dummyHash, password).catch(() => false);
    return false;
  }
  return verify(storedHash, password).catch(() => false);
}
