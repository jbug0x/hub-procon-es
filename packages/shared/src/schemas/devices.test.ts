import { describe, expect, it } from "vitest";

import { registrationCodeSchema } from "./devices";

describe("registrationCodeSchema", () => {
  it("aceita o código com minúsculas, espaços e hífen", () => {
    expect(registrationCodeSchema.parse(" abcd-2345 ")).toBe("ABCD2345");
  });
  it("rejeita letras ambíguas (O, I, 0, 1) e tamanho errado", () => {
    expect(registrationCodeSchema.safeParse("ABCD0123").success).toBe(false);
    expect(registrationCodeSchema.safeParse("ABC").success).toBe(false);
  });
});
