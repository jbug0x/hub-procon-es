import { registerDeviceResponseSchema } from "@hub/shared";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { sha256 } from "../auth/tokens";
import { devices } from "../db/schema";
import { createRegistrationCode, REGISTRATION_CODE_TTL_MS } from "../services/devices";
import { createTestApp } from "../test/app";
import { insertUser } from "../test/fixtures";

const { app, db, close } = createTestApp();
let adminId: string;

beforeAll(async () => {
  adminId = (await insertUser(db)).id;
});
afterAll(close);

const newCode = (deviceName = "Tablet 01 - Recepção", now?: Date) =>
  createRegistrationCode(db, { deviceName, createdBy: adminId, ...(now ? { now } : {}) });

const register = (code: string) =>
  app.inject({ method: "POST", url: "/devices/register", payload: { code } });
const me = (token?: string) =>
  app.inject({
    method: "GET",
    url: "/devices/me",
    headers: token ? { authorization: `Bearer ${token}` } : {},
  });

describe("POST /devices/register", () => {
  it("troca o código pelo token e o tablet passa a ser reconhecido", async () => {
    const { code } = await newCode();
    const res = await register(code);
    expect(res.statusCode).toBe(201);
    const body = registerDeviceResponseSchema.parse(res.json());
    expect(body.name).toBe("Tablet 01 - Recepção");

    const check = await me(body.token);
    expect(check.statusCode).toBe(200);
    expect(check.json()).toEqual({ deviceId: body.deviceId, name: body.name });
  });

  it("guarda só o hash do token", async () => {
    const { code } = await newCode();
    const { deviceId, token } = registerDeviceResponseSchema.parse((await register(code)).json());
    const [row] = await db.select().from(devices).where(eq(devices.id, deviceId));
    expect(row?.tokenHash).toBe(sha256(token));
    expect(JSON.stringify(row)).not.toContain(token);
  });

  it("aceita o código digitado com minúsculas e hífen", async () => {
    const { code } = await newCode();
    const typed = `${code.slice(0, 4)}-${code.slice(4)}`.toLowerCase();
    expect((await register(typed)).statusCode).toBe(201);
  });

  it("código só vale uma vez", async () => {
    const { code } = await newCode();
    expect((await register(code)).statusCode).toBe(201);
    const again = await register(code);
    expect(again.statusCode).toBe(400);
    expect(again.json().error).toBe("codigo_invalido");
  });

  it("dois tablets com o mesmo código ao mesmo tempo: só um registra", async () => {
    const { code } = await newCode();
    const results = await Promise.all([register(code), register(code)]);
    expect(results.map((r) => r.statusCode).sort()).toEqual([201, 400]);
  });

  it("código vencido não vale", async () => {
    const past = new Date(Date.now() - REGISTRATION_CODE_TTL_MS - 60_000);
    const { code } = await newCode("Tablet velho", past);
    const res = await register(code);
    expect(res.statusCode).toBe(400);
    expect(res.json().error).toBe("codigo_invalido");
  });

  it("código em formato errado é 400 sem consultar nada", async () => {
    const res = await register("123");
    expect(res.statusCode).toBe(400);
    expect(res.json().error).toBe("dados_invalidos");
  });
});

describe("autenticação do tablet", () => {
  it("sem token: 401 token_ausente", async () => {
    const res = await me();
    expect(res.statusCode).toBe(401);
    expect(res.json().error).toBe("token_ausente");
  });

  it("token desconhecido: 401 token_invalido", async () => {
    const res = await me("nao-existe");
    expect(res.statusCode).toBe(401);
    expect(res.json().error).toBe("token_invalido");
  });

  it("tablet desativado no painel: 403", async () => {
    const { code } = await newCode();
    const { deviceId, token } = registerDeviceResponseSchema.parse((await register(code)).json());
    await db
      .update(devices)
      .set({ active: false, deactivatedAt: new Date() })
      .where(eq(devices.id, deviceId));
    const res = await me(token);
    expect(res.statusCode).toBe(403);
    expect(res.json().error).toBe("tablet_desativado");
  });
});

describe("limite de requisições", () => {
  it("bloqueia chutes de código depois de 10 tentativas por minuto", async () => {
    const fresh = createTestApp();
    try {
      const statuses: number[] = [];
      for (let i = 0; i < 11; i++) {
        const res = await fresh.app.inject({
          method: "POST",
          url: "/devices/register",
          payload: { code: "ABCDEFGH" },
        });
        statuses.push(res.statusCode);
      }
      expect(statuses.slice(0, 10).every((s) => s === 400)).toBe(true);
      const last = await fresh.app.inject({
        method: "POST",
        url: "/devices/register",
        payload: { code: "ABCDEFGH" },
      });
      expect(statuses[10]).toBe(429);
      expect(last.json().error).toBe("muitas_requisicoes");
    } finally {
      await fresh.close();
    }
  });
});
