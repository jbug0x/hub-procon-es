import {
  deviceMeResponseSchema,
  healthResponseSchema,
  registerDeviceResponseSchema,
  registrationCodeSchema,
} from "@hub/shared";

import { createApiClient, type Fetch, normalizeApiUrl } from "../api/client";
import type { Store } from "../db/client";
import { getMeta, setMeta } from "../db/meta";
import { hashPin, isValidPin, PIN_MAX, PIN_MIN, type PinCrypto } from "./pin";
import type { SecretStore } from "./secrets";

export interface RegistrationDeps extends PinCrypto {
  store: Store;
  secrets: SecretStore;
  fetch?: Fetch | undefined;
}

export interface RegistrationInput {
  apiUrl: string;
  code: string;
  pin: string;
  pinConfirm: string;
}

export type RegistrationField = keyof RegistrationInput | "form";

export type RegistrationResult =
  | { ok: true; apiUrl: string; deviceName: string }
  | { ok: false; field: RegistrationField; message: string };

const fail = (field: RegistrationField, message: string): RegistrationResult => ({
  ok: false,
  field,
  message,
});

/**
 * Primeira abertura: troca o código gerado no painel pelo token do tablet.
 * Guarda o endereço da API e o nome no banco local, e o token e o hash do PIN no
 * armazenamento seguro. O token é gravado por último: ele é o sinal de "registrado".
 */
export async function registerTablet(
  input: RegistrationInput,
  deps: RegistrationDeps,
): Promise<RegistrationResult> {
  const apiUrl = normalizeApiUrl(input.apiUrl);
  if (!apiUrl) return fail("apiUrl", "Endereço inválido. Exemplo: http://10.0.0.10:3000");
  const code = registrationCodeSchema.safeParse(input.code);
  if (!code.success)
    return fail("code", "O código tem 8 letras e números, como aparece no painel.");
  if (!isValidPin(input.pin))
    return fail("pin", `O PIN deve ter de ${PIN_MIN} a ${PIN_MAX} números.`);
  if (input.pin !== input.pinConfirm) return fail("pinConfirm", "Os dois PINs não são iguais.");

  const api = createApiClient({ baseUrl: apiUrl, fetch: deps.fetch });
  const res = await api.post("/devices/register", registerDeviceResponseSchema, {
    code: code.data,
  });
  if (!res.ok) {
    if (res.kind === "offline") {
      return fail(
        "apiUrl",
        "A API não respondeu nesse endereço. Confira o endereço e se o tablet está na rede do Procon-ES.",
      );
    }
    if (res.kind === "invalid")
      return fail("form", "A API respondeu algo inesperado. Confira se o endereço está certo.");
    if (res.error === "codigo_invalido")
      return fail("code", "Código inválido, vencido ou já usado. Gere outro no painel.");
    if (res.status === 429)
      return fail("form", "Muitas tentativas. Espere um minuto e tente de novo.");
    return fail("form", `A API recusou o registro (${res.message || res.status}).`);
  }

  const pinHash = await hashPin(input.pin, deps);
  await deps.store.write(async (db) => {
    await setMeta(db, "apiUrl", apiUrl);
    await setMeta(db, "deviceId", res.data.deviceId);
    await setMeta(db, "deviceName", res.data.name);
  });
  await deps.secrets.set("hub.pinHash", pinHash);
  await deps.secrets.set("hub.deviceToken", res.data.token);
  return { ok: true, apiUrl, deviceName: res.data.name };
}

export interface Registration {
  apiUrl: string;
  deviceName: string;
}

/** O tablet está registrado se tem token e endereço da API. */
export async function currentRegistration(deps: Pick<RegistrationDeps, "store" | "secrets">) {
  const [token, apiUrl, deviceName] = await Promise.all([
    deps.secrets.get("hub.deviceToken"),
    getMeta(deps.store.db, "apiUrl"),
    getMeta(deps.store.db, "deviceName"),
  ]);
  if (!token || !apiUrl) return null;
  return { apiUrl, deviceName: deviceName ?? "" } satisfies Registration;
}

export type ChangeApiUrlResult =
  { ok: true; apiUrl: string; deviceName: string } | { ok: false; message: string };

/**
 * Troca o endereço da API (modo manutenção, depois do PIN). Só grava se o servidor novo
 * reconhece o token deste tablet (`GET /devices/me`) e é o mesmo registro: o token, a
 * fila e o ranking local continuam. Servidor com outro banco exige registrar de novo.
 * Antes de mandar o token, confere sem token (`GET /health`) se o endereço é mesmo a
 * API do Hub: endereço digitado errado não recebe o token (revisão LGPD da fase 3).
 */
export async function changeApiUrl(
  raw: string,
  deps: Pick<RegistrationDeps, "store" | "secrets" | "fetch">,
): Promise<ChangeApiUrlResult> {
  const apiUrl = normalizeApiUrl(raw);
  if (!apiUrl) return { ok: false, message: "Endereço inválido. Exemplo: http://10.0.0.10:3000" };
  const token = await deps.secrets.get("hub.deviceToken");
  if (!token) return { ok: false, message: "Este tablet não está registrado." };

  const offline = {
    ok: false as const,
    message:
      "A API não respondeu nesse endereço. Confira o endereço e se o tablet está na rede do Procon-ES.",
  };
  const health = await createApiClient({ baseUrl: apiUrl, fetch: deps.fetch }).get(
    "/health",
    healthResponseSchema,
  );
  if (!health.ok) {
    if (health.kind === "offline") return offline;
    return { ok: false, message: "Esse endereço não é da API do Hub. Confira o endereço." };
  }

  const api = createApiClient({ baseUrl: apiUrl, token, fetch: deps.fetch });
  const res = await api.get("/devices/me", deviceMeResponseSchema);
  const notThisServer = {
    ok: false as const,
    message:
      "Esse servidor não reconhece este tablet. Se for um servidor novo, o tablet precisa ser registrado de novo (limpar os dados do app nas configurações do Android).",
  };
  if (!res.ok) {
    if (res.kind === "offline") return offline;
    if (res.kind === "http" && (res.status === 401 || res.status === 403)) return notThisServer;
    if (res.kind === "http" && res.status === 429)
      return { ok: false, message: "Muitas tentativas. Espere um minuto e tente de novo." };
    return {
      ok: false,
      message: "A API respondeu algo inesperado. Confira se o endereço está certo.",
    };
  }
  const deviceId = await getMeta(deps.store.db, "deviceId");
  if (deviceId && deviceId !== res.data.deviceId) return notThisServer;

  await deps.store.write(async (db) => {
    await setMeta(db, "apiUrl", apiUrl);
    await setMeta(db, "deviceName", res.data.name);
  });
  return { ok: true, apiUrl, deviceName: res.data.name };
}
