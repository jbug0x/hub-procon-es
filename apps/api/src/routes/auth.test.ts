import { eq } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";

import { sessions, users } from "../db/schema";
import { SESSION_IDLE_MS } from "../services/sessions";
import { createTestApp } from "../test/app";
import { insertUser, loginAs, registerTablet, TEST_PASSWORD } from "../test/fixtures";

const { app, db, close } = createTestApp();
afterAll(close);

const login = (username: string, password: string) =>
  app.inject({ method: "POST", url: "/auth/login", payload: { username, password } });
const me = (headers: Record<string, string> = {}) =>
  app.inject({ method: "GET", url: "/auth/me", headers });

describe("login do painel", () => {
  it("entra, recebe cookie httpOnly/SameSite=Strict e /auth/me mostra o usuário", async () => {
    const { user, headers } = await loginAs(app, db, "editor");
    const res = await me(headers);
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ id: user.id, username: user.username, role: "editor" });

    const again = await login(user.username, TEST_PASSWORD);
    const cookie = again.cookies.find((c) => c.name === "hub_sessao");
    expect(cookie?.httpOnly).toBe(true);
    expect(cookie?.sameSite).toBe("Strict");
  });

  it("senha guardada como argon2id, nunca em claro", async () => {
    const { user } = await loginAs(app, db, "viewer");
    const [row] = await db.select().from(users).where(eq(users.id, user.id));
    expect(row?.passwordHash.startsWith("$argon2id$")).toBe(true);
    expect(row?.passwordHash).not.toContain(TEST_PASSWORD);
  });

  it("mesma resposta para senha errada, usuário inexistente e usuário desativado", async () => {
    const { user } = await loginAs(app, db, "viewer");
    await db.update(users).set({ active: false }).where(eq(users.id, user.id));
    for (const res of [
      await login(user.username, "senha-errada-000"),
      await login("nao-existe", TEST_PASSWORD),
      await login(user.username, TEST_PASSWORD),
    ]) {
      expect(res.statusCode).toBe(401);
      expect(res.json()).toEqual({
        error: "login_invalido",
        message: "Usuário ou senha incorretos.",
      });
    }
  });

  it("sair encerra a sessão", async () => {
    const { headers } = await loginAs(app, db, "viewer");
    expect((await app.inject({ method: "POST", url: "/auth/logout", headers })).statusCode).toBe(
      204,
    );
    expect((await me(headers)).statusCode).toBe(401);
  });

  it("sessão parada há mais de 2 h cai", async () => {
    const { user, headers } = await loginAs(app, db, "viewer");
    await db
      .update(sessions)
      .set({ lastSeenAt: new Date(Date.now() - SESSION_IDLE_MS - 1000) })
      .where(eq(sessions.userId, user.id));
    expect((await me(headers)).statusCode).toBe(401);
  });

  it("usuário desativado perde a sessão aberta", async () => {
    const { user, headers } = await loginAs(app, db, "editor");
    await db.update(users).set({ active: false }).where(eq(users.id, user.id));
    expect((await me(headers)).statusCode).toBe(401);
  });

  it("sem cookie: 401", async () => {
    const res = await me();
    expect(res.statusCode).toBe(401);
    expect(res.json().error).toBe("nao_autenticado");
  });
});

describe("tablet e painel não se misturam", () => {
  it("token de tablet não abre rota do painel, e cookie do painel não abre rota do tablet", async () => {
    const admin = await insertUser(db);
    const { token } = await registerTablet(db, admin.id);
    const panelWithToken = await app.inject({
      method: "GET",
      url: "/admin/users",
      headers: { authorization: `Bearer ${token}` },
    });
    expect(panelWithToken.statusCode).toBe(401);

    const { headers } = await loginAs(app, db, "admin");
    const tabletWithCookie = await app.inject({ method: "GET", url: "/devices/me", headers });
    expect(tabletWithCookie.statusCode).toBe(401);
  });
});

describe("POST /auth/password", () => {
  it("troca a própria senha, mantém esta sessão e derruba as outras", async () => {
    const { username, headers } = await loginAs(app, db, "editor");
    const other = await login(username, TEST_PASSWORD);
    const otherHeaders = {
      cookie: `hub_sessao=${other.cookies.find((c) => c.name === "hub_sessao")?.value}`,
    };

    const wrong = await app.inject({
      method: "POST",
      url: "/auth/password",
      headers,
      payload: { currentPassword: "errada-errada", newPassword: "nova-senha-forte-1" },
    });
    expect(wrong.statusCode).toBe(400);

    const ok = await app.inject({
      method: "POST",
      url: "/auth/password",
      headers,
      payload: { currentPassword: TEST_PASSWORD, newPassword: "nova-senha-forte-1" },
    });
    expect(ok.statusCode).toBe(204);
    expect((await me(headers)).statusCode).toBe(200);
    expect((await me(otherHeaders)).statusCode).toBe(401);
    expect((await login(username, "nova-senha-forte-1")).statusCode).toBe(200);
    expect((await login(username, TEST_PASSWORD)).statusCode).toBe(401);
  });

  it("senha nova curta demais é 400", async () => {
    const { headers } = await loginAs(app, db, "viewer");
    const res = await app.inject({
      method: "POST",
      url: "/auth/password",
      headers,
      payload: { currentPassword: TEST_PASSWORD, newPassword: "curta" },
    });
    expect(res.statusCode).toBe(400);
  });
});

describe("limite de tentativas de login", () => {
  it("bloqueia depois de 10 tentativas por minuto", async () => {
    const fresh = createTestApp();
    try {
      const statuses: number[] = [];
      for (let i = 0; i < 11; i++) {
        const res = await fresh.app.inject({
          method: "POST",
          url: "/auth/login",
          payload: { username: "ninguem", password: "x" },
        });
        statuses.push(res.statusCode);
      }
      expect(statuses.slice(0, 10).every((s) => s === 401)).toBe(true);
      expect(statuses[10]).toBe(429);
    } finally {
      await fresh.close();
    }
  });
});
