import { createHash, randomBytes } from "node:crypto";

import type { PinCrypto } from "../device/pin";
import type { SecretKey, SecretStore } from "../device/secrets";

export const nodePinCrypto: PinCrypto = {
  sha256Hex: async (text) => createHash("sha256").update(text).digest("hex"),
  randomHex: (bytes) => randomBytes(bytes).toString("hex"),
};

export function memorySecrets(): SecretStore & { data: Map<SecretKey, string> } {
  const data = new Map<SecretKey, string>();
  return {
    data,
    get: async (k) => data.get(k) ?? null,
    set: async (k, v) => void data.set(k, v),
    delete: async (k) => void data.delete(k),
  };
}

/** fetch falso: responde JSON com o status dado e guarda as chamadas. */
export function fakeFetch(status: number, body: unknown) {
  const calls: { url: string; init: RequestInit | undefined }[] = [];
  const fn = async (url: string, init?: RequestInit) => {
    calls.push({ url, init });
    return new Response(JSON.stringify(body), {
      status,
      headers: { "content-type": "application/json" },
    });
  };
  return Object.assign(fn, { calls });
}

export const offlineFetch = async (): Promise<Response> => {
  throw new TypeError("Network request failed");
};
