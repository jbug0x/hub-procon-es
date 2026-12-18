import {
  deviceMeResponseSchema,
  healthResponseSchema,
  registerDeviceResponseSchema,
  registrationCodeSchema,
} from "@hub/shared";

import { createApiClient, type Fetch, normalizeApiUrl } from "../api/client";
import type { Store } from "../db/client";
import { getMeta, serverEpoch, setMeta } from "../db/meta";
import { assets, gameContent, games, playEvents, scores } from "../db/schema";
import { hashPin, isValidPin, PIN_MAX, PIN_MIN, type PinCrypto } from "./pin";
import { forgetServer, loadSavedServers, rememberServer, type SavedServer } from "./saved-servers";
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
  await remember(deps.secrets, {
    apiUrl,
    deviceId: res.data.deviceId,
    deviceName: res.data.name,
    token: res.data.token,
  });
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
  // Mesmo registro, endereço novo: o guardado passa a apontar para cá.
  await remember(deps.secrets, {
    apiUrl,
    deviceId: res.data.deviceId,
    deviceName: res.data.name,
    token,
  });
  return { ok: true, apiUrl, deviceName: res.data.name };
}

export interface SwitchServerInput {
  apiUrl: string;
  code: string;
}

/**
 * Troca rápida de servidor (modo manutenção, depois do PIN): registra o tablet num
 * servidor com outro banco sem limpar os dados do app no Android.
 * - Só mexe em algo depois que o servidor novo aceitar o código. Recusou: nada muda.
 * - Apaga o que era do servidor antigo: jogos, perguntas, manifesto de imagens,
 *   pontuações (inclusive as que não subiram; o painel avisa antes) e eventos de uso.
 *   A versão do conteúdo volta a 0, e a próxima sincronização baixa tudo do novo.
 * - O PIN continua o mesmo. Os arquivos de imagem ficam: são por hash, e os que
 *   coincidirem são baixados de novo por cima.
 * - Soma 1 em `serverEpoch` na mesma transação: uma rodada de sincronização do servidor
 *   antigo ainda em andamento não grava mais nada.
 * - O registro do servidor atual fica guardado (`saved-servers.ts`): dá para voltar a ele
 *   depois sem código, com `returnToServer`.
 * O token novo é gravado ANTES da limpeza: se o app morrer no meio, o tablet fica com o
 * endereço antigo e o token novo (o antigo recusa, nada vai para o servidor errado e nada
 * é perdido); basta refazer a troca.
 */
export async function switchServer(
  input: SwitchServerInput,
  deps: Pick<RegistrationDeps, "store" | "secrets" | "fetch">,
): Promise<RegistrationResult> {
  const apiUrl = normalizeApiUrl(input.apiUrl);
  if (!apiUrl) return fail("apiUrl", "Endereço inválido. Exemplo: http://10.0.0.10:3000");
  const code = registrationCodeSchema.safeParse(input.code);
  if (!code.success)
    return fail("code", "O código tem 8 letras e números, como aparece no painel.");

  const res = await createApiClient({ baseUrl: apiUrl, fetch: deps.fetch }).post(
    "/devices/register",
    registerDeviceResponseSchema,
    { code: code.data },
  );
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
      return fail(
        "code",
        "Código inválido, vencido ou já usado. Gere outro no painel do servidor novo.",
      );
    if (res.status === 429)
      return fail("form", "Muitas tentativas. Espere um minuto e tente de novo.");
    return fail("form", `A API recusou o registro (${res.message || res.status}).`);
  }

  return activate(
    deps,
    { apiUrl, deviceId: res.data.deviceId, deviceName: res.data.name, token: res.data.token },
    "O servidor novo aceitou, mas o tablet não conseguiu gravar a troca. Gere outro código no painel e tente de novo.",
  );
}

/** Guarda o registro sem atrapalhar o fluxo se o armazenamento seguro falhar. */
async function remember(secrets: SecretStore, server: SavedServer): Promise<void> {
  await rememberServer(secrets, server).catch(() => undefined);
}

/** Registro em uso agora (para guardar antes de trocar). */
async function currentSaved(
  deps: Pick<RegistrationDeps, "store" | "secrets">,
): Promise<SavedServer | null> {
  const [token, apiUrl, deviceId, deviceName] = await Promise.all([
    deps.secrets.get("hub.deviceToken"),
    getMeta(deps.store.db, "apiUrl"),
    getMeta(deps.store.db, "deviceId"),
    getMeta(deps.store.db, "deviceName"),
  ]);
  if (!token || !apiUrl || !deviceId) return null;
  return { apiUrl, deviceId, deviceName: deviceName ?? "", token };
}

/**
 * Passa a usar `next`: guarda o registro atual, grava o token novo e limpa o banco local
 * numa transação (ver `switchServer`).
 */
async function activate(
  deps: Pick<RegistrationDeps, "store" | "secrets">,
  next: SavedServer,
  notSavedMessage: string,
): Promise<RegistrationResult> {
  const notSaved = fail("form", notSavedMessage);
  const now = await currentSaved(deps).catch(() => null);
  if (now) await remember(deps.secrets, now);
  try {
    await deps.secrets.set("hub.deviceToken", next.token);
  } catch {
    return notSaved;
  }
  try {
    await deps.store.write(async (db) => {
      const epoch = await serverEpoch(db);
      await db.delete(gameContent);
      await db.delete(games);
      await db.delete(assets);
      await db.delete(scores);
      await db.delete(playEvents);
      await setMeta(db, "serverEpoch", String(epoch + 1));
      await setMeta(db, "contentVersion", "0");
      await setMeta(db, "apiUrl", next.apiUrl);
      await setMeta(db, "deviceId", next.deviceId);
      await setMeta(db, "deviceName", next.deviceName);
    });
  } catch {
    return notSaved;
  }
  await remember(deps.secrets, next);
  return { ok: true, apiUrl: next.apiUrl, deviceName: next.deviceName };
}

/** Servidores guardados, menos o que está em uso (para a janela de troca). */
export async function otherSavedServers(
  deps: Pick<RegistrationDeps, "store" | "secrets">,
): Promise<{ apiUrl: string; deviceName: string }[]> {
  const current = await getMeta(deps.store.db, "apiUrl");
  return (await loadSavedServers(deps.secrets))
    .filter((s) => s.apiUrl !== current)
    .map(({ apiUrl, deviceName }) => ({ apiUrl, deviceName }));
}

export type ReturnResult =
  | { ok: true; apiUrl: string; deviceName: string }
  | { ok: false; message: string; forgotten: boolean };

/**
 * Volta a um servidor por onde o tablet já passou, sem código: confere sem token se o
 * endereço é a API do Hub (`/health`) e depois se o registro guardado ainda vale
 * (`/devices/me`, mesmo `deviceId`). Desativado no painel ou banco refeito: esquece o
 * registro e pede código novo. Depois, a mesma troca de `switchServer`.
 */
export async function returnToServer(
  apiUrl: string,
  deps: Pick<RegistrationDeps, "store" | "secrets" | "fetch">,
): Promise<ReturnResult> {
  const saved = (await loadSavedServers(deps.secrets)).find((s) => s.apiUrl === apiUrl);
  if (!saved) return { ok: false, message: "Esse servidor não está guardado.", forgotten: true };

  const offline = {
    ok: false as const,
    forgotten: false,
    message:
      "O servidor não respondeu. Confira se o tablet está na rede do Procon-ES e tente de novo.",
  };
  const health = await createApiClient({ baseUrl: apiUrl, fetch: deps.fetch }).get(
    "/health",
    healthResponseSchema,
  );
  if (!health.ok) {
    if (health.kind === "offline") return offline;
    return {
      ok: false,
      forgotten: false,
      message: "Esse endereço não responde mais como a API do Hub.",
    };
  }

  const res = await createApiClient({ baseUrl: apiUrl, token: saved.token, fetch: deps.fetch }).get(
    "/devices/me",
    deviceMeResponseSchema,
  );
  const gone = async () => {
    await forgetServer(deps.secrets, apiUrl).catch(() => undefined);
    return {
      ok: false as const,
      forgotten: true,
      message:
        "Esse servidor não aceita mais este tablet (desativado no painel ou banco refeito). Registre de novo com um código.",
    };
  };
  if (!res.ok) {
    if (res.kind === "offline") return offline;
    if (res.kind === "http" && (res.status === 401 || res.status === 403)) return gone();
    if (res.kind === "http" && res.status === 429)
      return {
        ok: false,
        forgotten: false,
        message: "Muitas tentativas. Espere um minuto e tente de novo.",
      };
    return {
      ok: false,
      forgotten: false,
      message: "A API respondeu algo inesperado. Tente de novo.",
    };
  }
  if (res.data.deviceId !== saved.deviceId) return gone();

  const result = await activate(
    deps,
    { ...saved, deviceName: res.data.name },
    "O tablet não conseguiu gravar a troca. Tente de novo.",
  );
  return result.ok ? result : { ok: false, forgotten: false, message: result.message };
}
