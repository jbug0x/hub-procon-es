/** Troca de números por letras usada para burlar o filtro ("P0RR4" → "PORRA"). */
const DIGIT_TO_LETTER: Readonly<Record<string, string>> = {
  "0": "O",
  "1": "I",
  "3": "E",
  "4": "A",
  "5": "S",
  "7": "T",
  "8": "B",
  "9": "G",
};

/** Maiúsculas e sem acentos ("Ção" → "CAO"). Mantém o que não for letra. */
export function toPlainUppercase(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toUpperCase();
}

/**
 * Forma usada só para COMPARAR com a lista de bloqueio:
 * maiúsculas, sem acento, números viram letras, só A–Z, letras repetidas colapsadas.
 * "Pûûtt4" → "PUTA".
 */
export function normalizeForBlocklist(text: string): string {
  return toPlainUppercase(text)
    .replace(/[0-9]/g, (digit) => DIGIT_TO_LETTER[digit] ?? "")
    .replace(/[^A-Z]/g, "")
    .replace(/(.)\1+/g, "$1");
}
