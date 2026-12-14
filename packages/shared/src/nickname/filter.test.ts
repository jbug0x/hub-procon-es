import { describe, expect, it } from "vitest";

import { checkNickname } from "./filter";
import { normalizeForBlocklist } from "./normalize";

const blocked = (raw: string) =>
  expect(checkNickname(raw)).toEqual({ ok: false, reason: "apelido_bloqueado" });
const allowed = (raw: string, nickname = raw) =>
  expect(checkNickname(raw)).toEqual({ ok: true, nickname });

describe("normalizeForBlocklist", () => {
  it("põe em maiúsculas, tira acentos, troca números e colapsa repetidas", () => {
    expect(normalizeForBlocklist("Pûûtt4")).toBe("PUTA");
    expect(normalizeForBlocklist("p0rr4")).toBe("PORA");
    expect(normalizeForBlocklist("a.b-c d")).toBe("ABCD");
  });
});

describe("checkNickname", () => {
  it("aceita apelidos comuns e devolve em maiúsculas", () => {
    allowed("LUANA");
    allowed("zeca", "ZECA");
    allowed("A");
    allowed("  bia ", "BIA");
  });

  it("tira acentos do apelido gravado", () => {
    allowed("JOÃO", "JOAO");
    allowed("Zé", "ZE");
  });

  it("rejeita formato inválido", () => {
    for (const raw of ["", "   ", "LUANAS", "AB CD", "AB1", "Z-Z", "😀"]) {
      expect(checkNickname(raw)).toEqual({ ok: false, reason: "apelido_invalido" });
    }
  });

  it("bloqueia termo exato", () => {
    blocked("PUTA");
    blocked("MERDA");
    blocked("CU");
    blocked("PAU");
  });

  it("bloqueia termo dentro do apelido", () => {
    blocked("XPUTA");
    blocked("APUTO");
    blocked("UFDPX");
    blocked("SEXOO");
  });

  it("bloqueia troca de número por letra", () => {
    blocked("P0RR4");
    blocked("PUT4");
    blocked("M3RDA");
    blocked("5EX0");
  });

  it("bloqueia letras repetidas", () => {
    blocked("PUUTA");
    blocked("PUTTA");
    blocked("CUUU");
    blocked("PAAAU");
  });

  it("bloqueia com acentos e minúsculas", () => {
    blocked("pútá");
    blocked("Mérda");
    blocked("cú");
  });

  it("termos curtos só bloqueiam o apelido inteiro", () => {
    allowed("CURSO");
    allowed("PAULO");
    allowed("ROLAR");
    allowed("LUCAS");
    allowed("ANUSK");
  });

  it("não bloqueia palavras inocentes parecidas", () => {
    allowed("CACTO");
    allowed("PELE");
    allowed("KKK");
    allowed("ISSO");
  });
});
