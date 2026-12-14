import { NICKNAME_MAX_LENGTH } from "../constants";
import { BLOCKED_ANYWHERE, BLOCKED_EXACT } from "./blocklist";
import { normalizeForBlocklist, toPlainUppercase } from "./normalize";

export type NicknameCheck =
  { ok: true; nickname: string } | { ok: false; reason: "apelido_invalido" | "apelido_bloqueado" };

const NICKNAME_PATTERN = new RegExp(`^[A-Z]{1,${NICKNAME_MAX_LENGTH}}$`);

// A lista passa pela mesma normalização do apelido (ex.: "ARROM" vira "AROM").
const anywhere = [...new Set(BLOCKED_ANYWHERE.map(normalizeForBlocklist))].filter(Boolean);
const exact = new Set(BLOCKED_EXACT.map(normalizeForBlocklist).filter(Boolean));

function isBlocked(nickname: string): boolean {
  // Confere a forma original e a colapsada: "PUTTA" e "PUUTA" viram "PUTA".
  const forms = new Set([toPlainUppercase(nickname), normalizeForBlocklist(nickname)]);
  for (const form of forms) {
    if (exact.has(form)) return true;
    if (anywhere.some((term) => form.includes(term))) return true;
  }
  return false;
}

/**
 * Filtro único de apelidos, usado no tablet (antes de salvar) e na API (ao receber).
 * Aceita acentos e minúsculas na entrada e devolve o apelido como será gravado: A–Z, 1 a 5 letras.
 */
export function checkNickname(raw: string): NicknameCheck {
  if (isBlocked(raw)) return { ok: false, reason: "apelido_bloqueado" };

  const nickname = toPlainUppercase(raw.trim());
  if (!NICKNAME_PATTERN.test(nickname)) return { ok: false, reason: "apelido_invalido" };

  return { ok: true, nickname };
}
