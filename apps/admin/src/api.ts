import { apiErrorSchema, assetSchema } from "@hub/shared";
import type { z } from "zod";

let onUnauthorized: (() => void) | null = null;

/** Chamado quando a API responde 401 (sessão vencida ou derrubada): o painel volta ao login. */
export function setUnauthorizedHandler(fn: (() => void) | null) {
  onUnauthorized = fn;
}

export type ApiResult<T> =
  { ok: true; data: T } | { ok: false; status: number; error: string; message: string };

/** Envia uma imagem (capa) para `POST /admin/assets`, em multipart. */
export async function uploadImage(
  file: File,
  doFetch: typeof fetch = fetch,
): Promise<ApiResult<z.infer<typeof assetSchema>>> {
  const form = new FormData();
  form.append("file", file);
  let res: Response;
  try {
    res = await doFetch("/admin/assets", {
      method: "POST",
      credentials: "same-origin",
      body: form,
    });
  } catch {
    return { ok: false, status: 0, error: "sem_rede", message: "A API não respondeu." };
  }
  return readResponse("/admin/assets", res, assetSchema);
}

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
  return readResponse(path, res, schema);
}

async function readResponse<S extends z.ZodType>(
  path: string,
  res: Response,
  schema: S,
): Promise<ApiResult<z.infer<S>>> {
  const json: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401 && path !== "/auth/login") onUnauthorized?.();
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
