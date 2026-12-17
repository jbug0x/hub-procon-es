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
import { Link, useParams } from "react-router";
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
    </section>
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
    if (
      status === "archived" &&
      game.status !== "archived" &&
      !window.confirm(
        "Arquivar o jogo? Ele some dos tablets e da lista principal (dá para restaurar).",
      )
    )
      return;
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
              {GAME_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABELS[s]}
                </option>
              ))}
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
