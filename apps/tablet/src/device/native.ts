// Implementações reais (só no app): armazenamento seguro e criptografia do Expo.
import * as Crypto from "expo-crypto";
import * as SecureStore from "expo-secure-store";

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
