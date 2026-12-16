import { describe, expect, it } from "vitest";

import { nodePinCrypto } from "../test/fakes";
import { hashPin, isValidPin, verifyPin } from "./pin";

describe("PIN do quiosque", () => {
  it("aceita só 4 a 8 números", () => {
    expect(["1234", "12345678"].every(isValidPin)).toBe(true);
    expect(["123", "123456789", "12a4", ""].some(isValidPin)).toBe(false);
  });

  it("guarda só o hash com sal; confere o certo e recusa o errado", async () => {
    const stored = await hashPin("4821", nodePinCrypto);
    expect(stored).not.toContain("4821");
    expect(stored).toMatch(/^v1:[0-9a-f]{32}:[0-9a-f]{64}$/);
    expect(await verifyPin("4821", stored, nodePinCrypto)).toBe(true);
    expect(await verifyPin("4822", stored, nodePinCrypto)).toBe(false);
    expect(await verifyPin("4821", "lixo", nodePinCrypto)).toBe(false);
  });

  it("mesmo PIN gera hashes diferentes (sal aleatório)", async () => {
    expect(await hashPin("1111", nodePinCrypto)).not.toBe(await hashPin("1111", nodePinCrypto));
  });
});
