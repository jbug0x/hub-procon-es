import {
  type AdminDevice,
  adminDeviceSchema,
  type RegistrationCodeResponse,
  registrationCodeResponseSchema,
} from "@hub/shared";
import { type FormEvent, useState } from "react";
import { z } from "zod";

import { api } from "../api";
import { useApi } from "../useApi";

const listSchema = z.array(adminDeviceSchema);
const NAME_MAX = 60;
/** Sem sincronizar há mais que isso: vale olhar o tablet. */
const STALE_DAYS = 7;

const dateTime = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
const daysSince = (iso: string) => (Date.now() - Date.parse(iso)) / 86_400_000;
/** "ABCD2345" → "ABCD-2345": mais fácil de ler em voz alta e digitar. */
const spaced = (code: string) => `${code.slice(0, 4)}-${code.slice(4)}`;

/** Tablets (só admin): gerar código de registro, renomear, desativar e reativar. */
export function TabletsPage() {
  const { data, error, reload } = useApi("/admin/devices", listSchema);
  const [registering, setRegistering] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const update = async (d: AdminDevice, body: { name?: string; active?: boolean }, ok: string) => {
    setBusy(d.id);
    setMessage(null);
    const r = await api(`/admin/devices/${d.id}`, adminDeviceSchema, { method: "PATCH", body });
    setBusy(null);
    if (!r.ok) {
      setMessage({ ok: false, text: r.message });
      return false;
    }
    setMessage({ ok: true, text: ok });
    await reload();
    return true;
  };

  const toggle = (d: AdminDevice) => {
    if (
      d.active &&
      !window.confirm(
        `Desativar “${d.name}”?\n\nO tablet para de sincronizar na hora (pontuações e conteúdo novo). Ele continua funcionando sem rede, e você pode reativar depois.`,
      )
    )
      return;
    void update(
      d,
      { active: !d.active },
      d.active ? `“${d.name}” foi desativado.` : `“${d.name}” foi reativado.`,
    );
  };

  const active = data?.filter((d) => d.active) ?? [];
  const inactive = data?.filter((d) => !d.active) ?? [];

  return (
    <section className="page">
      <div className="page-head">
        <h1 className="page-title">Tablets</h1>
        {!registering && (
          <div className="page-actions">
            <button
              type="button"
              className="button button-primary"
              onClick={() => setRegistering(true)}
            >
              + Registrar tablet
            </button>
          </div>
        )}
      </div>
      {registering && (
        <RegisterForm
          onDone={() => {
            setRegistering(false);
            void reload();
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
      {data && data.length === 0 && (
        <div className="card muted">
          Nenhum tablet registrado. Use “Registrar tablet” para gerar o código da primeira abertura.
        </div>
      )}
      {[
        { title: "Em uso", list: active },
        { title: "Desativados", list: inactive },
      ].map(
        ({ title, list }) =>
          list.length > 0 && (
            <div key={title} className="card table-card">
              <h2 className="section-title table-title">{title}</h2>
              <table className="table">
                <thead>
                  <tr>
                    <th>Nome</th>
                    <th>Registrado em</th>
                    <th>Última sincronização</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {list.map((d) => (
                    <tr key={d.id}>
                      <td>
                        {editing === d.id ? (
                          <RenameForm
                            device={d}
                            busy={busy === d.id}
                            onCancel={() => setEditing(null)}
                            onSave={async (name) => {
                              if (await update(d, { name }, `Nome trocado para “${name}”.`))
                                setEditing(null);
                            }}
                          />
                        ) : (
                          <strong>{d.name}</strong>
                        )}
                      </td>
                      <td>{dateTime(d.registeredAt)}</td>
                      <td>
                        {d.lastSyncAt ? dateTime(d.lastSyncAt) : "Nunca sincronizou"}
                        {d.active && d.lastSyncAt && daysSince(d.lastSyncAt) > STALE_DAYS && (
                          <span className="warn small block">
                            Há mais de {STALE_DAYS} dias sem sincronizar
                          </span>
                        )}
                      </td>
                      <td className="num row-actions">
                        {editing !== d.id && (
                          <>
                            <button
                              type="button"
                              className="button button-small"
                              disabled={busy !== null}
                              onClick={() => setEditing(d.id)}
                            >
                              Renomear
                            </button>
                            <button
                              type="button"
                              className={
                                d.active
                                  ? "button button-small button-danger"
                                  : "button button-small"
                              }
                              disabled={busy !== null}
                              onClick={() => toggle(d)}
                            >
                              {busy === d.id ? "…" : d.active ? "Desativar" : "Reativar"}
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ),
      )}
    </section>
  );
}

function RenameForm({
  device,
  busy,
  onCancel,
  onSave,
}: {
  device: AdminDevice;
  busy: boolean;
  onCancel: () => void;
  onSave: (name: string) => Promise<void>;
}) {
  const [name, setName] = useState(device.name);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || trimmed === device.name) return onCancel();
    void onSave(trimmed);
  };
  return (
    <form className="inline-form" onSubmit={submit}>
      <input
        className="input"
        aria-label="Novo nome do tablet"
        maxLength={NAME_MAX}
        value={name}
        onChange={(e) => setName(e.target.value)}
        autoFocus
      />
      <button type="submit" className="button button-small button-primary" disabled={busy}>
        Salvar
      </button>
      <button type="button" className="button button-small" onClick={onCancel} disabled={busy}>
        Cancelar
      </button>
    </form>
  );
}

/** Gera o código de uso único. Ele aparece só aqui, uma vez (a API guarda só o hash). */
function RegisterForm({ onDone }: { onDone: () => void }) {
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<RegistrationCodeResponse | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setError("Dê um nome ao tablet, como “Tablet 03 - Recepção”.");
    setBusy(true);
    const r = await api("/admin/devices/registration-codes", registrationCodeResponseSchema, {
      method: "POST",
      body: { deviceName: name },
    });
    setBusy(false);
    if (!r.ok) return setError(r.message);
    setCreated(r.data);
  };

  if (created)
    return (
      <div className="card form">
        <h2 className="section-title">Código de “{created.deviceName}”</h2>
        <p className="registration-code" aria-label={`Código ${created.code.split("").join(" ")}`}>
          {spaced(created.code)}
        </p>
        <ol className="steps small">
          <li>Abra o app no tablet novo e digite este código na tela de registro.</li>
          <li>Vale uma vez só, até {dateTime(created.expiresAt)}. Depois disso, gere outro.</li>
          <li>
            Anote agora: ao fechar esta caixa o código não aparece de novo (o servidor guarda só uma
            impressão dele).
          </li>
        </ol>
        <div className="form-actions">
          <button type="button" className="button button-primary" onClick={onDone}>
            Pronto, já anotei
          </button>
        </div>
      </div>
    );

  return (
    <form className="card form" onSubmit={(e) => void submit(e)}>
      <h2 className="section-title">Registrar tablet</h2>
      <p className="muted small">Dê um nome que diga onde o tablet fica. Não use nome de pessoa.</p>
      <label className="field">
        <span className="field-label">Nome do tablet</span>
        <input
          className="input"
          maxLength={NAME_MAX}
          placeholder="Tablet 03 - Recepção"
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoFocus
        />
      </label>
      <div className="form-error" role="alert">
        {error}
      </div>
      <div className="form-actions">
        <button type="button" className="button" onClick={onDone} disabled={busy}>
          Cancelar
        </button>
        <button type="submit" className="button button-primary" disabled={busy}>
          {busy ? "Gerando…" : "Gerar código"}
        </button>
      </div>
    </form>
  );
}
