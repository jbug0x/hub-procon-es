import { PASSWORD_MIN_LENGTH } from "@hub/shared";
import { type FormEvent, useState } from "react";
import { z } from "zod";

import { api } from "../api";

export function PasswordPage() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setDone(false);
    if (next.length < PASSWORD_MIN_LENGTH)
      return setError(`A senha nova precisa ter pelo menos ${PASSWORD_MIN_LENGTH} caracteres.`);
    if (next !== confirm) return setError("As duas senhas novas não são iguais.");
    if (next === current) return setError("A senha nova precisa ser diferente da atual.");
    setBusy(true);
    setError(null);
    const r = await api("/auth/password", z.unknown(), {
      method: "POST",
      body: { currentPassword: current, newPassword: next },
    });
    setBusy(false);
    if (!r.ok) return setError(r.message);
    setCurrent("");
    setNext("");
    setConfirm("");
    setDone(true);
  };

  return (
    <section className="page">
      <h1 className="page-title">Trocar senha</h1>
      <form className="card form" onSubmit={(e) => void submit(e)}>
        <label className="field">
          <span className="field-label">Senha atual</span>
          <input
            className="input"
            type="password"
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
            autoComplete="current-password"
            required
          />
        </label>
        <label className="field">
          <span className="field-label">Senha nova</span>
          <input
            className="input"
            type="password"
            value={next}
            onChange={(e) => setNext(e.target.value)}
            autoComplete="new-password"
            required
          />
          <span className="field-hint">Pelo menos {PASSWORD_MIN_LENGTH} caracteres.</span>
        </label>
        <label className="field">
          <span className="field-label">Repita a senha nova</span>
          <input
            className="input"
            type="password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            autoComplete="new-password"
            required
          />
        </label>
        <div className="form-error" role="alert">
          {error}
        </div>
        {done && (
          <p className="notice notice-success" role="status">
            Senha trocada. Suas sessões em outros computadores foram encerradas.
          </p>
        )}
        <button type="submit" className="button button-primary" disabled={busy}>
          {busy ? "Salvando…" : "Trocar senha"}
        </button>
      </form>
    </section>
  );
}
