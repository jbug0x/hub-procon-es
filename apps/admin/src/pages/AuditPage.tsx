import { type AuditEntry, auditEntrySchema } from "@hub/shared";
import { useEffect, useState } from "react";
import { z } from "zod";

import { api } from "../api";
import { actionText, changes, fieldText, subject, valueText } from "../audit-text";

const PAGE = 50;
const listSchema = z.array(auditEntrySchema);

const dateTime = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "medium" });

/** Auditoria (só admin): quem fez o quê e quando. Só leitura; mais recentes primeiro. */
export function AuditPage() {
  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [end, setEnd] = useState(false);
  const [open, setOpen] = useState<number | null>(null);

  const load = async (before?: number) => {
    setLoading(true);
    const r = await api(
      `/admin/audit?limit=${PAGE}${before ? `&before=${before}` : ""}`,
      listSchema,
    );
    setLoading(false);
    if (!r.ok) return setError(r.message);
    setError(null);
    setEntries((prev) => (before ? [...prev, ...r.data] : r.data));
    setEnd(r.data.length < PAGE);
  };

  useEffect(() => {
    void load();
  }, []);

  return (
    <section className="page">
      <h1 className="page-title">Auditoria</h1>
      <p className="muted">
        Tudo o que foi alterado no painel (e pelos comandos do servidor), com quem fez e quando. Os
        registros não podem ser editados nem apagados. Clique numa linha para ver o que mudou.
      </p>
      {error && <p className="form-error">{error}</p>}
      {entries.length === 0 && !loading && !error && (
        <div className="card muted">Nenhum registro ainda.</div>
      )}
      {entries.length > 0 && (
        <div className="card table-card">
          <table className="table audit-table">
            <thead>
              <tr>
                <th>Quando</th>
                <th>Quem</th>
                <th>O quê</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((e) => (
                <AuditRow
                  key={e.id}
                  entry={e}
                  open={open === e.id}
                  onToggle={() => setOpen(open === e.id ? null : e.id)}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}
      {loading && <p className="muted">Carregando…</p>}
      {!loading && !end && entries.length > 0 && (
        <button
          type="button"
          className="button"
          onClick={() => void load(entries[entries.length - 1]?.id)}
        >
          Carregar mais antigos
        </button>
      )}
    </section>
  );
}

function AuditRow({
  entry: e,
  open,
  onToggle,
}: {
  entry: AuditEntry;
  open: boolean;
  onToggle: () => void;
}) {
  const what = subject(e.before, e.after);
  const diff = changes(e.before, e.after);
  const created = e.before === null || e.before === undefined;
  return (
    <>
      <tr className="audit-row">
        <td className="nowrap">{dateTime(e.at)}</td>
        <td>
          <strong>{e.username}</strong>
        </td>
        <td>
          <button
            type="button"
            className="audit-toggle"
            aria-expanded={open}
            onClick={onToggle}
            disabled={diff.length === 0}
          >
            <span>{actionText(e.action)}</span>
            {what && <span className="muted small block audit-subject">{what}</span>}
          </button>
        </td>
      </tr>
      {open && diff.length > 0 && (
        <tr className="audit-detail">
          <td colSpan={3}>
            <table className="diff">
              <thead>
                <tr>
                  <th>Campo</th>
                  {!created && <th>Antes</th>}
                  <th>{created ? "Valor" : "Depois"}</th>
                </tr>
              </thead>
              <tbody>
                {diff.map((c) => (
                  <tr key={c.key}>
                    <td>{fieldText(c.key)}</td>
                    {!created && <td className="diff-before">{valueText(c.before)}</td>}
                    <td className="diff-after">{valueText(c.after)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </td>
        </tr>
      )}
    </>
  );
}
