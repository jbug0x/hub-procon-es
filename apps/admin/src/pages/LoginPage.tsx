import { type FormEvent, useState } from "react";

import { Header } from "../components/Header";
import { useSession } from "../session";

export function LoginPage({ expired }: { expired: boolean }) {
  const { login } = useSession();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    const err = await login(username, password);
    setBusy(false);
    if (err) {
      setError(err);
      setPassword("");
    }
  };

  return (
    <div className="shell">
      <Header />
      <main className="login">
        <form className="card login-card" onSubmit={(e) => void submit(e)}>
          <h1 className="page-title">Entrar no painel</h1>
          {expired && !error && (
            <p className="notice">Sua sessão terminou. Entre de novo para continuar.</p>
          )}
          <label className="field">
            <span className="field-label">Usuário</span>
            <input
              className="input"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              autoFocus
              required
            />
          </label>
          <label className="field">
            <span className="field-label">Senha</span>
            <input
              className="input"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
          </label>
          <div className="form-error" role="alert">
            {error}
          </div>
          <button type="submit" className="button button-primary" disabled={busy}>
            {busy ? "Entrando…" : "Entrar"}
          </button>
          <p className="muted small">
            Acesso só para a equipe do Procon-ES. Esqueceu a senha? Peça a um administrador.
          </p>
        </form>
      </main>
    </div>
  );
}
