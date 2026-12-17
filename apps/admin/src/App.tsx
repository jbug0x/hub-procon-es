import type { ReactNode } from "react";
import { Navigate, Route, Routes } from "react-router";

import { Header } from "./components/Header";
import { Layout } from "./components/Layout";
import { GamePage } from "./pages/GamePage";
import { GamesPage } from "./pages/GamesPage";
import { HomePage } from "./pages/HomePage";
import { RankingPage } from "./pages/RankingPage";
import { StatsPage } from "./pages/StatsPage";
import { LoginPage } from "./pages/LoginPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { PasswordPage } from "./pages/PasswordPage";
import { SoonPage } from "./pages/SoonPage";
import { useSession, useUser } from "./session";

export function App() {
  const { state, retry } = useSession();
  if (state.status === "loading") return <Waiting text="Carregando…" />;
  if (state.status === "offline")
    return (
      <Waiting text="A API não respondeu. Confira se ela está ligada.">
        <button type="button" className="button button-primary" onClick={retry}>
          Tentar de novo
        </button>
      </Waiting>
    );
  if (state.status === "out") return <LoginPage expired={state.expired} />;
  return <SignedIn />;
}

function SignedIn() {
  const user = useUser();
  const admin = user.role === "admin";
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="jogos" element={<GamesPage />} />
        <Route path="jogos/:id" element={<GamePage />} />
        <Route path="ranking" element={<RankingPage />} />
        <Route path="estatisticas" element={<StatsPage />} />
        {admin && (
          <>
            <Route path="tablets" element={<SoonPage title="Tablets" step={6} />} />
            <Route path="usuarios" element={<SoonPage title="Usuários" step={6} />} />
            <Route path="auditoria" element={<SoonPage title="Auditoria" step={6} />} />
          </>
        )}
        <Route path="senha" element={<PasswordPage />} />
        <Route path="entrar" element={<Navigate to="/" replace />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}

function Waiting({ text, children }: { text: string; children?: ReactNode }) {
  return (
    <div className="shell">
      <Header />
      <main className="login">
        <div className="card login-card">
          <p>{text}</p>
          {children}
        </div>
      </main>
    </div>
  );
}
