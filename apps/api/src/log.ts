/**
 * Serializador de erro para os logs. Quando uma consulta falha, o drizzle-orm monta a
 * mensagem com os PARÂMETROS da consulta ("Failed query: ... params: ...") e guarda
 * `.params` no erro. Esses parâmetros podem ser hash de senha, hash de token ou código.
 * Aqui só ficam o SQL (sem valores), o código do Postgres e a restrição violada.
 */
export function safeError(value: unknown, depth = 0): unknown {
  if (!(value instanceof Error)) return value;
  const e = value as Error & {
    query?: unknown;
    params?: unknown;
    code?: unknown;
    constraint?: unknown;
  };
  const isQueryError = "params" in e && typeof e.query === "string";
  const message = isQueryError ? `Falha na consulta: ${String(e.query)}` : e.message;
  return {
    type: e.name,
    message,
    // A primeira linha da pilha repete a mensagem original (com os parâmetros).
    stack: e.stack?.split(e.message).join(message),
    ...(typeof e.code === "string" ? { code: e.code } : {}),
    ...(typeof e.constraint === "string" ? { constraint: e.constraint } : {}),
    ...(depth < 3 && e.cause !== undefined ? { cause: safeError(e.cause, depth + 1) } : {}),
  };
}

/** Formato que o logger do Fastify espera para o serializador `err`. */
export function serializeError(err: Error): {
  [key: string]: unknown;
  type: string;
  message: string;
  stack: string;
} {
  const safe = safeError(err) as { type: string; message: string; stack?: string };
  return { ...safe, stack: safe.stack ?? "" };
}
