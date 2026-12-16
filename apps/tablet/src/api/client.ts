import { apiErrorSchema } from "@hub/shared";
import type { z } from "zod";

/**
 * Cliente da API interna (o único servidor com quem o tablet fala). Nunca lança erro:
 * devolve um resultado que a tela ou a sincronização tratam. Nada de token em log.
 */
export type ApiResult<T> =
  | { ok: true; status: number; data: T }
  /** Sem resposta: fora da rede do Procon, API desligada ou endereço errado. */
  | { ok: false; kind: "offline" }
  /** A API respondeu com erro (`error` é o código, ex.: "codigo_invalido"). */
  | { ok: false; kind: "http"; status: number; error: string; message: string }
  /** A API respondeu algo fora do contrato (versão incompatível?). */
  | { ok: false; kind: "invalid"; status: number };

export type Fetch = (input: string, init?: RequestInit) => Promise<Response>;

export interface ApiClientOptions {
  baseUrl: string;
  token?: string | undefined;
  fetch?: Fetch | undefined;
  timeoutMs?: number | undefined;
}

export const API_TIMEOUT_MS = 8000;

/**
 * Normaliza o endereço digitado no registro. Só http/https, sem usuário/senha embutidos,
 * sem barra no fim. Devolve null se não for um endereço aceitável.
 */
export function normalizeApiUrl(raw: string): string | null {
  const text = raw.trim();
  const withScheme = /^[a-z]+:\/\//i.test(text) ? text : `http://${text}`;
  let url: URL;
  try {
    url = new URL(withScheme);
  } catch {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  if (url.username || url.password || url.search || url.hash || !url.hostname) return null;
  return `${url.protocol}//${url.host}${url.pathname}`.replace(/\/+$/, "");
}

export function createApiClient({
  baseUrl,
  token,
  fetch: doFetch = fetch,
  timeoutMs = API_TIMEOUT_MS,
}: ApiClientOptions) {
  async function request<S extends z.ZodType>(
    method: "GET" | "POST",
    path: string,
    schema: S,
    body?: unknown,
  ): Promise<ApiResult<z.infer<S>>> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let res: Response;
    try {
      const headers: Record<string, string> = { accept: "application/json" };
      if (body !== undefined) headers["content-type"] = "application/json";
      if (token) headers.authorization = `Bearer ${token}`;
      res = await doFetch(`${baseUrl}${path}`, {
        method,
        headers,
        signal: controller.signal,
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      });
    } catch {
      return { ok: false, kind: "offline" };
    } finally {
      clearTimeout(timer);
    }

    let json: unknown;
    try {
      json = await res.json();
    } catch {
      json = undefined;
    }
    if (!res.ok) {
      const parsed = apiErrorSchema.safeParse(json);
      return parsed.success
        ? { ok: false, kind: "http", status: res.status, ...parsed.data }
        : { ok: false, kind: "http", status: res.status, error: "desconhecido", message: "" };
    }
    const parsed = schema.safeParse(json);
    return parsed.success
      ? { ok: true, status: res.status, data: parsed.data as z.infer<S> }
      : { ok: false, kind: "invalid", status: res.status };
  }

  /** Download de arquivo (imagens). Mesmo tratamento de erro, mas devolve os bytes. */
  async function getBytes(path: string): Promise<ApiResult<Uint8Array>> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs * 4);
    try {
      const headers: Record<string, string> = {};
      if (token) headers.authorization = `Bearer ${token}`;
      const res = await doFetch(`${baseUrl}${path}`, {
        method: "GET",
        headers,
        signal: controller.signal,
      });
      if (!res.ok) {
        const parsed = apiErrorSchema.safeParse(await res.json().catch(() => undefined));
        return parsed.success
          ? { ok: false, kind: "http", status: res.status, ...parsed.data }
          : { ok: false, kind: "http", status: res.status, error: "desconhecido", message: "" };
      }
      return { ok: true, status: res.status, data: new Uint8Array(await res.arrayBuffer()) };
    } catch {
      return { ok: false, kind: "offline" };
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    getBytes,
    get: <S extends z.ZodType>(path: string, schema: S) => request("GET", path, schema),
    post: <S extends z.ZodType>(path: string, schema: S, body: unknown) =>
      request("POST", path, schema, body),
  };
}

export type ApiClient = ReturnType<typeof createApiClient>;
