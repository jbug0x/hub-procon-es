import { apiErrorSchema } from "@hub/shared";
import type { z } from "zod";

export type ApiResult<T> =
  { ok: true; data: T } | { ok: false; status: number; error: string; message: string };

/**
 * Chamada à API no mesmo endereço do painel (cookie de sessão vai junto sozinho).
 * Resposta validada com o schema; falha de rede vira status 0.
 */
export async function api<S extends z.ZodType>(
  path: string,
  schema: S,
  init: { method?: string; body?: unknown } = {},
  doFetch: typeof fetch = fetch,
): Promise<ApiResult<z.infer<S>>> {
  let res: Response;
  try {
    res = await doFetch(path, {
      method: init.method ?? "GET",
      credentials: "same-origin",
      headers: init.body === undefined ? {} : { "content-type": "application/json" },
      body: init.body === undefined ? null : JSON.stringify(init.body),
    });
  } catch {
    return { ok: false, status: 0, error: "sem_rede", message: "A API não respondeu." };
  }
  const json: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const err = apiErrorSchema.safeParse(json);
    return err.success
      ? { ok: false, status: res.status, ...err.data }
      : { ok: false, status: res.status, error: "erro_http", message: `Erro ${res.status}` };
  }
  const parsed = schema.safeParse(json);
  return parsed.success
    ? { ok: true, data: parsed.data }
    : {
        ok: false,
        status: res.status,
        error: "resposta_invalida",
        message: "Resposta inesperada da API.",
      };
}
