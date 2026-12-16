// Implementações reais (só no app): armazenamento seguro e criptografia do Expo.
import * as Crypto from "expo-crypto";
import { Directory, File, Paths } from "expo-file-system";
import * as SecureStore from "expo-secure-store";

import type { AssetFiles } from "../sync/engine";
import type { PinCrypto } from "./pin";
import type { SecretStore } from "./secrets";

export const secureStore: SecretStore = {
  get: (key) => SecureStore.getItemAsync(key),
  set: (key, value) => SecureStore.setItemAsync(key, value),
  delete: (key) => SecureStore.deleteItemAsync(key),
};

export const pinCrypto: PinCrypto = {
  sha256Hex: (text) => Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, text),
  randomHex: (bytes) =>
    Array.from(Crypto.getRandomBytes(bytes), (b) => b.toString(16).padStart(2, "0")).join(""),
};

export const newId = () => Crypto.randomUUID();

const assetsDir = () => new Directory(Paths.document, "assets");

/** Imagens em `<documentos do app>/assets/<sha256>`. */
export const assetFiles: AssetFiles = {
  async write(sha256, bytes) {
    const dir = assetsDir();
    if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
    // Grava em `.part` e só então renomeia: se o app morrer no meio, não fica
    // arquivo pela metade com o nome do hash.
    const part = new File(dir, `${sha256}.part`);
    if (part.exists) part.delete();
    part.create();
    await part.write(bytes);
    const final = new File(dir, sha256);
    if (final.exists) final.delete();
    await part.move(final);
  },
};

/** Endereço local de uma imagem (para o <Image>). Use só se `downloadedAt` estiver preenchido. */
export const assetUri = (sha256: string) => new File(assetsDir(), sha256).uri;

export const sha256Bytes = async (bytes: Uint8Array) => {
  const digest = await Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256, new Uint8Array(bytes));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
};
