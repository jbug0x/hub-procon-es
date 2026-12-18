import {
  type AdminUser,
  adminUserSchema,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  USER_ROLES,
  usernameSchema,
  type UserRole,
} from "@hub/shared";
import { type FormEvent, useState } from "react";
import { z } from "zod";

import { api } from "../api";
import { ROLE_LABELS } from "../menu";
import { useUser } from "../session";
import { useApi } from "../useApi";

const listSchema = z.array(adminUserSchema);

/** O que cada perfil pode fazer, em uma linha (tabela "Perfis do painel" na arquitetura). */
const ROLE_HELP: Record<UserRole, string> = {
  admin: "Tudo: jogos, ranking, tablets, usuários e auditoria.",
  editor: "Edita perguntas, imagens e textos, e oculta entradas do ranking.",
  viewer: "Só vê jogos, ranking e estatísticas.",
};

const date = (iso: string) => new Date(iso).toLocaleDateString("pt-BR");

/** Usuários do painel (só admin). Ninguém é apagado: desativar tira o acesso e guarda o histórico. */
export function UsersPage() {
  const me = useUser();
  const { data, error, reload } = useApi("/admin/users", listSchema);
  const [creating, setCreating] = useState(false);
  const [resetting, setResetting] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const update = async (
    u: AdminUser,
    body: { role?: UserRole; active?: boolean; password?: string },
    ok: string,
  ) => {
    setBusy(u.id);
    setMessage(null);
    const r = await api(`/admin/users/${u.id}`, adminUserSchema, { method: "PATCH", body });
    setBusy(null);
    if (!r.ok) {
      setMessage({ ok: false, text: r.message });
      return false;
    }
    setMessage({ ok: true, text: ok });
    await reload();
    return true;
  };

  const changeRole = (u: AdminUser, role: UserRole) => {
    if (
      !window.confirm(
        `Trocar o perfil de “${u.username}” para ${ROLE_LABELS[role]}?\n\n${ROLE_HELP[role]}\nA pessoa precisa entrar de novo no painel.`,
      )
    )
      return;
    void update(u, { role }, `“${u.username}” agora é ${ROLE_LABELS[role]}.`);
  };

  const toggle = (u: AdminUser) => {
    if (
      u.active &&
      !window.confirm(
        `Desativar “${u.username}”?\n\nA pessoa sai do painel na hora e não consegue mais entrar. O histórico dela na auditoria continua. Dá para reativar depois.`,
      )
    )
      return;
    void update(
      u,
      { active: !u.active },
      u.active ? `“${u.username}” foi desativado.` : `“${u.username}” foi reativado.`,
    );
  };

  return (
    <section className="page">
      <div className="page-head">
        <h1 className="page-title">Usuários</h1>
        {!creating && (
          <div className="page-actions">
            <button
              type="button"
              className="button button-primary"
              onClick={() => setCreating(true)}
            >
              + Novo usuário
            </button>
          </div>
        )}
      </div>
      <p className="muted">
        Só servidores do Procon-ES. O login é um apelido de acesso (ex.: “maria.souza”): sem e-mail
        nem CPF.
      </p>
      {creating && (
        <NewUserForm
          onDone={(created) => {
            setCreating(false);
            if (created) {
              setMessage({
                ok: true,
                text: `Usuário “${created.username}” criado. Passe a senha para a pessoa pessoalmente e peça que ela a troque no primeiro acesso.`,
              });
              void reload();
            }
          }}
        />
      )}
      {message && (
        <p className={message.ok ? "notice notice-success" : "form-error"} role="status">
          {message.text}
        </p>
      )}
      {error && <p className="form-error">{error}</p>}
      {!data && !error && <p className="muted">Carregando…</p>}
      {data && (
        <div className="card table-card">
          <table className="table">
            <thead>
              <tr>
                <th>Usuário</th>
                <th>Perfil</th>
                <th>Criado em</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {data.map((u) => {
                const self = u.id === me.id;
                return (
                  <tr key={u.id} className={u.active ? undefined : "row-inactive"}>
                    <td>
                      <strong>{u.username}</strong>
                      {self && <span className="muted small block">Você</span>}
                      {!u.active && <span className="muted small block">Desativado</span>}
                      {resetting === u.id && (
                        <PasswordForm
                          busy={busy === u.id}
                          onCancel={() => setResetting(null)}
                          onSave={async (password) => {
                            if (
                              await update(
                                u,
                                { password },
                                `Senha de “${u.username}” redefinida. Passe a nova senha pessoalmente.`,
                              )
                            )
                              setResetting(null);
                          }}
                        />
                      )}
                    </td>
                    <td>
                      {self || !u.active ? (
                        ROLE_LABELS[u.role]
                      ) : (
                        <select
                          className="input input-small"
                          aria-label={`Perfil de ${u.username}`}
                          value={u.role}
                          disabled={busy !== null}
                          onChange={(e) => changeRole(u, e.target.value as UserRole)}
                        >
                          {USER_ROLES.map((r) => (
                            <option key={r} value={r}>
                              {ROLE_LABELS[r]}
                            </option>
                          ))}
                        </select>
                      )}
                    </td>
                    <td>{date(u.createdAt)}</td>
                    <td className="num row-actions">
                      {self ? (
                        <span className="muted small">Troque a sua em “Trocar senha”</span>
                      ) : (
                        <>
                          {u.active && resetting !== u.id && (
                            <button
                              type="button"
                              className="button button-small"
                              disabled={busy !== null}
                              onClick={() => setResetting(u.id)}
                            >
                              Nova senha
                            </button>
                          )}
                          <button
                            type="button"
                            className={
                              u.active ? "button button-small button-danger" : "button button-small"
                            }
                            disabled={busy !== null}
                            onClick={() => toggle(u)}
                          >
                            {busy === u.id ? "…" : u.active ? "Desativar" : "Reativar"}
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function PasswordForm({
  busy,
  onCancel,
  onSave,
}: {
  busy: boolean;
  onCancel: () => void;
  onSave: (password: string) => Promise<void>;
}) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (password.length < PASSWORD_MIN_LENGTH)
      return setError(`A senha precisa ter pelo menos ${PASSWORD_MIN_LENGTH} caracteres.`);
    void onSave(password);
  };
  return (
    <form className="inline-form" onSubmit={submit}>
      <input
        className="input"
        type="password"
        autoComplete="new-password"
        aria-label="Nova senha"
        placeholder={`Nova senha (mín. ${PASSWORD_MIN_LENGTH})`}
        maxLength={PASSWORD_MAX_LENGTH}
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        autoFocus
      />
      <button type="submit" className="button button-small button-primary" disabled={busy}>
        Salvar
      </button>
      <button type="button" className="button button-small" onClick={onCancel} disabled={busy}>
        Cancelar
      </button>
      {error && <span className="form-error small block">{error}</span>}
    </form>
  );
}

function NewUserForm({ onDone }: { onDone: (created: AdminUser | null) => void }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<UserRole>("viewer");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const name = usernameSchema.safeParse(username);
    if (!name.success) return setError(name.error.issues[0]?.message ?? "Usuário inválido.");
    if (password.length < PASSWORD_MIN_LENGTH)
      return setError(`A senha precisa ter pelo menos ${PASSWORD_MIN_LENGTH} caracteres.`);
    setBusy(true);
    const r = await api("/admin/users", adminUserSchema, {
      method: "POST",
      body: { username: name.data, password, role },
    });
    setBusy(false);
    if (!r.ok) return setError(r.message);
    onDone(r.data);
  };

  return (
    <form className="card form" onSubmit={(e) => void submit(e)}>
      <h2 className="section-title">Novo usuário</h2>
      <label className="field">
        <span className="field-label">Usuário (login)</span>
        <input
          className="input"
          autoComplete="off"
          maxLength={32}
          placeholder="maria.souza"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          autoFocus
        />
        <span className="muted small">
          De 3 a 32 letras minúsculas, números, ponto, hífen ou sublinhado.
        </span>
      </label>
      <label className="field">
        <span className="field-label">Senha inicial</span>
        <input
          className="input"
          type="password"
          autoComplete="new-password"
          maxLength={PASSWORD_MAX_LENGTH}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <span className="muted small">Pelo menos {PASSWORD_MIN_LENGTH} caracteres.</span>
      </label>
      <fieldset className="field role-choice">
        <legend className="field-label">Perfil</legend>
        {USER_ROLES.map((r) => (
          <label key={r} className="radio">
            <input
              type="radio"
              name="role"
              value={r}
              checked={role === r}
              onChange={() => setRole(r)}
            />
            <span>
              <strong>{ROLE_LABELS[r]}</strong>
              <span className="muted small block">{ROLE_HELP[r]}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <div className="form-error" role="alert">
        {error}
      </div>
      <div className="form-actions">
        <button type="button" className="button" onClick={() => onDone(null)} disabled={busy}>
          Cancelar
        </button>
        <button type="submit" className="button button-primary" disabled={busy}>
          {busy ? "Criando…" : "Criar usuário"}
        </button>
      </div>
    </form>
  );
}
