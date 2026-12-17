import {
  adminGameSchema,
  adminGameTypeSchema,
  GAME_AUDIENCES,
  GAME_DESCRIPTION_MAX,
  GAME_TITLE_MAX,
  type GameAudience,
} from "@hub/shared";
import { type FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router";
import { z } from "zod";

import { api } from "../api";
import { AUDIENCE_LABELS, STATUS_LABELS } from "../labels";
import { useUser } from "../session";
import { useApi } from "../useApi";

const listSchema = z.array(adminGameSchema);

export function GamesPage() {
  const user = useUser();
  const [archived, setArchived] = useState(false);
  const [creating, setCreating] = useState(false);
  const { data, error } = useApi(`/admin/games?archived=${archived}`, listSchema);

  return (
    <section className="page">
      <div className="page-head">
        <h1 className="page-title">{archived ? "Jogos arquivados" : "Jogos"}</h1>
        <div className="page-actions">
          <button type="button" className="button" onClick={() => setArchived(!archived)}>
            {archived ? "← Jogos em uso" : "Ver arquivados"}
          </button>
          {user.role === "admin" && !archived && !creating && (
            <button
              type="button"
              className="button button-primary"
              onClick={() => setCreating(true)}
            >
              + Novo jogo
            </button>
          )}
        </div>
      </div>
      {creating && <NewGameForm onCancel={() => setCreating(false)} />}
      {error && <p className="form-error">{error}</p>}
      {!data && !error && <p className="muted">Carregando…</p>}
      {data && data.length === 0 && (
        <div className="card muted">
          {archived ? "Nenhum jogo arquivado." : "Nenhum jogo cadastrado."}
        </div>
      )}
      {data && data.length > 0 && (
        <div className="card table-card">
          <table className="table">
            <thead>
              <tr>
                <th>Jogo</th>
                <th>Público</th>
                <th>Estado</th>
                <th className="num">Perguntas</th>
              </tr>
            </thead>
            <tbody>
              {data.map((g) => (
                <tr key={g.id}>
                  <td>
                    <Link to={`/jogos/${g.id}`} className="game-link">
                      <Cover sha256={g.coverSha256} title={g.title} />
                      <span>
                        <strong>{g.title}</strong>
                        <span className="muted small block">
                          {g.description || "Sem descrição"}
                        </span>
                      </span>
                    </Link>
                  </td>
                  <td>
                    <span className={`tag tag-${g.audience}`}>{AUDIENCE_LABELS[g.audience]}</span>
                  </td>
                  <td>
                    <span className={`game-status game-status-${g.status}`}>
                      {STATUS_LABELS[g.status]}
                    </span>
                    {g.status === "active" && g.activeItems === 0 && (
                      <span className="warn small block">Ativo sem perguntas</span>
                    )}
                  </td>
                  <td className="num">{g.activeItems}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export function Cover({ sha256, title }: { sha256: string | null; title: string }) {
  return sha256 ? (
    <img className="cover" src={`/admin/assets/${sha256}`} alt="" />
  ) : (
    <span className="cover cover-empty" aria-hidden="true">
      {title.slice(0, 1).toUpperCase()}
    </span>
  );
}

function NewGameForm({ onCancel }: { onCancel: () => void }) {
  const navigate = useNavigate();
  const types = useApi("/admin/game-types", z.array(adminGameTypeSchema));
  const [typeId, setTypeId] = useState("quiz");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [audience, setAudience] = useState<GameAudience>("todos");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 3) return setError("Escreva um título com pelo menos 3 letras.");
    setBusy(true);
    const r = await api("/admin/games", adminGameSchema, {
      method: "POST",
      body: { typeId, title, description, audience },
    });
    setBusy(false);
    if (!r.ok) return setError(r.message);
    void navigate(`/jogos/${r.data.id}`);
  };

  return (
    <form className="card form" onSubmit={(e) => void submit(e)}>
      <h2 className="section-title">Novo jogo</h2>
      <p className="muted small">
        O jogo nasce oculto: só aparece nos tablets quando você o ativar.
      </p>
      <label className="field">
        <span className="field-label">Tipo</span>
        <select className="input" value={typeId} onChange={(e) => setTypeId(e.target.value)}>
          {(types.data ?? [{ id: "quiz", name: "Quiz" }]).map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <span className="field-label">Título</span>
        <input
          className="input"
          maxLength={GAME_TITLE_MAX}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
      </label>
      <label className="field">
        <span className="field-label">Descrição (aparece no cartão)</span>
        <input
          className="input"
          maxLength={GAME_DESCRIPTION_MAX}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </label>
      <label className="field">
        <span className="field-label">Público</span>
        <select
          className="input"
          value={audience}
          onChange={(e) => setAudience(e.target.value as GameAudience)}
        >
          {GAME_AUDIENCES.map((a) => (
            <option key={a} value={a}>
              {AUDIENCE_LABELS[a]}
            </option>
          ))}
        </select>
      </label>
      <div className="form-error" role="alert">
        {error}
      </div>
      <div className="form-actions">
        <button type="button" className="button" onClick={onCancel} disabled={busy}>
          Cancelar
        </button>
        <button type="submit" className="button button-primary" disabled={busy}>
          {busy ? "Criando…" : "Criar jogo"}
        </button>
      </div>
    </form>
  );
}
