import { REGISTRATION_CODE_ALPHABET, registrationCodeSchema } from "@hub/shared";
import { describe, expect, it } from "vitest";

import { generateRegistrationCode, generateToken, sha256 } from "./tokens";

describe("tokens", () => {
  it("gera tokens longos e diferentes", () => {
    const a = generateToken();
    expect(a.length).toBeGreaterThanOrEqual(43);
    expect(a).not.toBe(generateToken());
  });

  it("gera códigos que o schema do tablet aceita", () => {
    for (let i = 0; i < 200; i++) {
      const code = generateRegistrationCode();
      expect(registrationCodeSchema.parse(code)).toBe(code);
      expect([...code].every((c) => REGISTRATION_CODE_ALPHABET.includes(c))).toBe(true);
    }
  });

  it("sha256 em hex", () => {
    expect(sha256("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });
});
