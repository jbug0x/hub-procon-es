/**
 * Texto curto de um erro para o log local. Nunca a mensagem inteira: erros do
 * SQLite/Drizzle trazem a consulta e os parâmetros ("Failed query: ... params: ..."),
 * e um parâmetro pode ser um apelido. Fica só o tipo e o começo da primeira linha.
 */
export function errorText(err: unknown): string {
  const name = err instanceof Error ? err.name : typeof err;
  const message = err instanceof Error ? err.message : "";
  const first = (message.split("\n")[0] ?? "").split(/params:/i)[0] ?? "";
  const short = first
    .replace(/^Failed query:.*$/i, "falha de consulta")
    .trim()
    .slice(0, 80);
  return short ? `${name}: ${short}` : name;
}
