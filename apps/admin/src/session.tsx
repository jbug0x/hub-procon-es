import { type SessionUser, sessionUserSchema } from "@hub/shared";
import { createContext, type ReactNode, useCallback, useContext, useEffect, useState } from "react";
import { z } from "zod";

import { api, setUnauthorizedHandler } from "./api";

type SessionState =
  | { status: "loading" }
  | { status: "offline" }
  | { status: "out"; expired: boolean }
  | { status: "in"; user: SessionUser };

interface Session {
  state: SessionState;
  login: (username: string, password: string) => Promise<string | null>;
  logout: () => Promise<void>;
  retry: () => void;
}

const SessionContext = createContext<Session | null>(null);

/**
 * Sessão do painel: o cookie `hub_sessao` é `httpOnly` (o navegador guarda, o painel não
 * lê). Ao abrir, pergunta à API quem está logado (`/auth/me`).
 */
export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SessionState>({ status: "loading" });

  const load = useCallback(async () => {
    setState({ status: "loading" });
    const me = await api("/auth/me", sessionUserSchema);
    if (me.ok) setState({ status: "in", user: me.data });
    else setState(me.status === 0 ? { status: "offline" } : { status: "out", expired: false });
  }, []);

  useEffect(() => {
    void load();
    // Sessão venceu no meio do uso: volta ao login avisando.
    setUnauthorizedHandler(() =>
      setState((s) => (s.status === "in" ? { status: "out", expired: true } : s)),
    );
    return () => setUnauthorizedHandler(null);
  }, [load]);

  const login = useCallback(async (username: string, password: string) => {
    const r = await api("/auth/login", sessionUserSchema, {
      method: "POST",
      body: { username, password },
    });
    if (r.ok) {
      setState({ status: "in", user: r.data });
      return null;
    }
    if (r.status === 429) return "Muitas tentativas. Espere um minuto e tente de novo.";
    if (r.status === 0) return "A API não respondeu. Confira se ela está ligada.";
    if (r.status === 400) return "Preencha usuário e senha.";
    return r.message;
  }, []);

  const logout = useCallback(async () => {
    await api("/auth/logout", z.unknown(), { method: "POST" });
    setState({ status: "out", expired: false });
  }, []);

  return (
    <SessionContext.Provider value={{ state, login, logout, retry: () => void load() }}>
      {children}
    </SessionContext.Provider>
  );
}

export function useSession() {
  const s = useContext(SessionContext);
  if (!s) throw new Error("useSession fora do SessionProvider");
  return s;
}

/** Usuário logado (só dentro das páginas protegidas). */
export function useUser(): SessionUser {
  const { state } = useSession();
  if (state.status !== "in") throw new Error("useUser sem sessão");
  return state.user;
}
