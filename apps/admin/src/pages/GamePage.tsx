import {
  type AdminGameDetail,
  adminContentItemSchema,
  adminGameDetailSchema,
  adminGameSchema,
  GAME_AUDIENCES,
  GAME_DESCRIPTION_MAX,
  GAME_STATUSES,
  GAME_TITLE_MAX,
  type GameAudience,
  type GameStatus,
} from "@hub/shared";
import { type FormEvent, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { z } from "zod";

import { api, uploadImage } from "../api";
import { contentEditorFor } from "../games";
import { AUDIENCE_LABELS, STATUS_HELP, STATUS_LABELS } from "../labels";
import { useUser } from "../session";
import { useApi } from "../useApi";
import { Cover } from "./GamesPage";

export function GamePage() {
  const { id = "" } = useParams();
  const user = useUser();
  const { data: game, error, reload } = useApi(`/admin/games/${id}`, adminGameDetailSchema);
  const canEdit = user.role !== "viewer";
  const base = `/admin/games/${id}`;
  const done = async (r: { ok: boolean; message?: string }) => {
    await reload();
    return r.ok ? null : (r.message ?? "Erro");
  };

  if (error) return <Back error={error} />;
  if (!game) return <p className="muted">Carregando…</p>;
  const Editor = contentEditorFor(game.typeId);

  return (
    <section className="page">
      <Link to="/jogos" className="back">
        ← Jogos
      </Link>
      <div className="page-head">
        <h1 className="page-title">{game.title}</h1>
        <span className={`game-status game-status-${game.status}`}>
          {STATUS_LABELS[game.status]}
        </span>
      </div>
      {game.status === "archived" && (
        <RestoreBox gameId={game.id} isAdmin={user.role === "admin"} onDone={reload} />
      )}
      {game.status === "active" && game.activeItems === 0 && (
        <p className="notice notice-warn">
          Este jogo está ativo, mas sem perguntas: nos tablets ele abre vazio.
        </p>
      )}
      <GameForm
        key={game.updatedAt}
        game={game}
        canEdit={canEdit}
        isAdmin={user.role === "admin"}
        onSaved={reload}
      />
      {Editor ? (
        <Editor
          items={game.items}
          canEdit={canEdit}
          onCreate={async (data) =>
            done(
              await api(`${base}/content`, adminContentItemSchema, {
                method: "POST",
                body: { data },
              }),
            )
          }
          onUpdate={async (itemId, data) =>
            done(
              await api(`${base}/content/${itemId}`, adminContentItemSchema, {
                method: "PUT",
                body: { data },
              }),
            )
          }
          onArchive={async (itemId) =>
            done(await api(`${base}/content/${itemId}/archive`, z.unknown(), { method: "POST" }))
          }
        />
      ) : (
        <div className="card muted">
          Este painel ainda não sabe editar o conteúdo de jogos do tipo “{game.typeId}”.
        </div>
      )}
      {user.role === "admin" && game.status !== "archived" && (
        <ArchiveBox gameId={game.id} title={game.title} />
      )}
    </section>
  );
}

/**
 * "Remover" um jogo é arquivar (nada é apagado de verdade): some dos tablets e da lista
 * principal, e estatísticas e ranking ficam guardados. Só admin; pede confirmação.
 */
function ArchiveBox({ gameId, title }: { gameId: string; title: string }) {
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const archive = async () => {
    if (
      !window.confirm(
        `Arquivar “${title}”?\n\nO jogo sai dos tablets na próxima sincronização e some da lista principal. Estatísticas e ranking ficam guardados, e dá para restaurar depois em “Ver arquivados”.`,
      )
    )
      return;
    setBusy(true);
    const r = await api(`/admin/games/${gameId}`, adminGameSchema, {
      method: "PATCH",
      body: { status: "archived" },
    });
    setBusy(false);
    if (!r.ok) return setError(r.message);
    void navigate("/jogos");
  };

  return (
    <div className="card danger-box">
      <div>
        <h2 className="section-title">Remover jogo</h2>
        <p className="muted small">
          O jogo é arquivado: sai dos tablets e da lista, mas as estatísticas e o ranking ficam
          guardados. Dá para restaurar depois.
        </p>
        {error && <p className="form-error">{error}</p>}
      </div>
      <button
        type="button"
        className="button button-danger"
        disabled={busy}
        onClick={() => void archive()}
      >
        {busy ? "Arquivando…" : "Arquivar jogo"}
      </button>
    </div>
  );
}

/** Aviso de jogo arquivado; o admin pode restaurar (volta oculto, para revisar antes). */
function RestoreBox({
  gameId,
  isAdmin,
  onDone,
}: {
  gameId: string;
  isAdmin: boolean;
  onDone: () => Promise<void>;
}) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const restore = async () => {
    setBusy(true);
    const r = await api(`/admin/games/${gameId}`, adminGameSchema, {
      method: "PATCH",
      body: { status: "hidden" },
    });
    setBusy(false);
    if (!r.ok) return setError(r.message);
    await onDone();
  };

  return (
    <div className="notice notice-warn restore-box">
      <span>
        Este jogo está arquivado: não aparece nos tablets nem na lista principal.
        {isAdmin && " Ao restaurar, ele volta oculto; ative quando estiver pronto."}
        {error && <span className="form-error block">{error}</span>}
      </span>
      {isAdmin && (
        <button
          type="button"
          className="button button-small"
          disabled={busy}
          onClick={() => void restore()}
        >
          {busy ? "Restaurando…" : "Restaurar jogo"}
        </button>
      )}
    </div>
  );
}

function Back({ error }: { error: string }) {
  return (
    <section className="page">
      <Link to="/jogos" className="back">
        ← Jogos
      </Link>
      <p className="form-error">{error}</p>
    </section>
  );
}

/** Ficha do jogo: textos, público, capa (admin e editor) e estado (só admin). */
function GameForm({
  game,
  canEdit,
  isAdmin,
  onSaved,
}: {
  game: AdminGameDetail;
  canEdit: boolean;
  isAdmin: boolean;
  onSaved: () => Promise<void>;
}) {
  const [title, setTitle] = useState(game.title);
  const [description, setDescription] = useState(game.description);
  const [audience, setAudience] = useState<GameAudience>(game.audience);
  const [status, setStatus] = useState<GameStatus>(game.status);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const patch = async (body: Record<string, unknown>, okText: string) => {
    setBusy(true);
    setMessage(null);
    const r = await api(`/admin/games/${game.id}`, adminGameSchema, { method: "PATCH", body });
    setBusy(false);
    if (!r.ok) return setMessage({ ok: false, text: r.message });
    setMessage({ ok: true, text: okText });
    await onSaved();
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 3)
      return setMessage({ ok: false, text: "O título precisa de pelo menos 3 letras." });
    const body: Record<string, unknown> = { title, description, audience };
    if (isAdmin && status !== game.status) body.status = status;
    void patch(body, "Alterações salvas. Os tablets recebem na próxima sincronização.");
  };

  const pickCover = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setMessage(null);
    const up = await uploadImage(file);
    setBusy(false);
    if (!up.ok) return setMessage({ ok: false, text: up.message });
    await patch({ coverAssetId: up.data.id }, "Capa trocada.");
  };

  return (
    <form className="card game-form" onSubmit={submit}>
      <div className="game-form-cover">
        <Cover sha256={game.coverSha256} title={game.title} />
        {canEdit && (
          <label className="button button-small">
            Trocar capa
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="sr-only"
              disabled={busy}
              onChange={(e) => void pickCover(e.target.files?.[0])}
            />
          </label>
        )}
        <span className="muted small">PNG, JPEG ou WebP até 5 MB. Sem fotos de pessoas.</span>
      </div>
      <div className="game-form-fields">
        <label className="field">
          <span className="field-label">Título</span>
          <input
            className="input"
            maxLength={GAME_TITLE_MAX}
            value={title}
            disabled={!canEdit}
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>
        <label className="field">
          <span className="field-label">Descrição (aparece no cartão)</span>
          <input
            className="input"
            maxLength={GAME_DESCRIPTION_MAX}
            value={description}
            disabled={!canEdit}
            onChange={(e) => setDescription(e.target.value)}
          />
        </label>
        <div className="field-row">
          <label className="field">
            <span className="field-label">Público</span>
            <select
              className="input"
              value={audience}
              disabled={!canEdit}
              onChange={(e) => setAudience(e.target.value as GameAudience)}
            >
              {GAME_AUDIENCES.map((a) => (
                <option key={a} value={a}>
                  {AUDIENCE_LABELS[a]}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span className="field-label">Estado nos tablets</span>
            <select
              className="input"
              value={status}
              disabled={!isAdmin}
              onChange={(e) => setStatus(e.target.value as GameStatus)}
            >
              {GAME_STATUSES.filter((s) => s !== "archived" || game.status === "archived").map(
                (s) => (
                  <option key={s} value={s}>
                    {STATUS_LABELS[s]}
                  </option>
                ),
              )}
            </select>
            <span className="field-hint">{STATUS_HELP[status]}</span>
          </label>
        </div>
        {message && (
          <p className={message.ok ? "notice notice-success" : "form-error"}>{message.text}</p>
        )}
        {canEdit && (
          <div className="form-actions">
            <button type="submit" className="button button-primary" disabled={busy}>
              {busy ? "Salvando…" : "Salvar ficha"}
            </button>
          </div>
        )}
      </div>
    </form>
  );
}
