import { type AdminScore, adminGameSchema, adminScoreSchema } from "@hub/shared";
import { useState } from "react";
import { z } from "zod";

import { api } from "../api";
import { useUser } from "../session";
import { useApi } from "../useApi";

const gamesSchema = z.array(adminGameSchema);
const scoresSchema = z.array(adminScoreSchema);

/** "2026-12-17" → "17/12/2026" (o observador recebe só o dia). */
const shortDay = (date: string) => `${date.slice(8, 10)}/${date.slice(5, 7)}/${date.slice(0, 4)}`;
const dateTime = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });

/**
 * Moderação do ranking (ADR 0010): ocultar tira a pontuação do ranking "Geral" e, na
 * próxima sincronização, do ranking "Este tablet" do aparelho que a gravou.
 */
export function RankingPage() {
  const user = useUser();
  const canEdit = user.role !== "viewer";
  const games = useApi("/admin/games", gamesSchema);
  const [gameId, setGameId] = useState<string | null>(null);
  const [hidden, setHidden] = useState(false);
  const selected = gameId ?? games.data?.[0]?.id ?? null;

  return (
    <section className="page">
      <h1 className="page-title">Ranking</h1>
      <p className="muted">
        Oculte apelidos ofensivos ou pontuações indevidas. A pontuação some do ranking geral na hora
        e do ranking do tablet que a gravou na próxima sincronização. Nada é apagado: dá para
        reexibir.
      </p>
      {games.error && <p className="form-error">{games.error}</p>}
      {games.data && games.data.length === 0 && (
        <div className="card muted">Nenhum jogo cadastrado.</div>
      )}
      {games.data && selected && (
        <>
          <div className="ranking-toolbar">
            <label className="field ranking-game">
              <span className="field-label">Jogo</span>
              <select
                className="input"
                value={selected}
                onChange={(e) => setGameId(e.target.value)}
              >
                {games.data.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.title}
                  </option>
                ))}
              </select>
            </label>
            <div className="tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={!hidden}
                className={hidden ? "tab" : "tab tab-active"}
                onClick={() => setHidden(false)}
              >
                No ranking
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={hidden}
                className={hidden ? "tab tab-active" : "tab"}
                onClick={() => setHidden(true)}
              >
                Ocultadas
              </button>
            </div>
          </div>
          <ScoresTable
            key={`${selected}-${hidden}`}
            gameId={selected}
            hidden={hidden}
            canEdit={canEdit}
          />
        </>
      )}
    </section>
  );
}

function ScoresTable({
  gameId,
  hidden,
  canEdit,
}: {
  gameId: string;
  hidden: boolean;
  canEdit: boolean;
}) {
  const { data, error, reload } = useApi(
    `/admin/games/${gameId}/scores?hidden=${hidden}`,
    scoresSchema,
  );
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const toggle = async (s: AdminScore) => {
    if (
      !hidden &&
      !window.confirm(
        `Ocultar “${s.nickname}” (${s.points} pontos)?\n\nSai do ranking geral agora e do ranking do tablet “${s.deviceName}” na próxima sincronização.`,
      )
    )
      return;
    setBusy(s.id);
    setMessage(null);
    const r = await api(`/admin/scores/${s.id}/${hidden ? "unhide" : "hide"}`, adminScoreSchema, {
      method: "POST",
    });
    setBusy(null);
    if (!r.ok) return setMessage({ ok: false, text: r.message });
    setMessage({
      ok: true,
      text: hidden ? `“${s.nickname}” voltou ao ranking.` : `“${s.nickname}” foi ocultado.`,
    });
    await reload();
  };

  if (error) return <p className="form-error">{error}</p>;
  if (!data) return <p className="muted">Carregando…</p>;

  return (
    <>
      {message && (
        <p className={message.ok ? "notice notice-success" : "form-error"} role="status">
          {message.text}
        </p>
      )}
      {data.length === 0 ? (
        <div className="card muted">
          {hidden ? "Nenhuma pontuação ocultada neste jogo." : "Ninguém pontuou neste jogo ainda."}
        </div>
      ) : (
        <div className="card table-card">
          <table className="table">
            <thead>
              <tr>
                {!hidden && <th className="num">#</th>}
                <th>Apelido</th>
                <th className="num">Pontos</th>
                <th>Jogado em</th>
                <th>Tablet</th>
                {hidden && <th>Ocultada</th>}
                {canEdit && <th />}
              </tr>
            </thead>
            <tbody>
              {data.map((s, i) => (
                <tr key={s.id}>
                  {!hidden && <td className="num">{i + 1}º</td>}
                  <td>
                    <strong className="nickname">{s.nickname}</strong>
                  </td>
                  <td className="num">{s.points}</td>
                  <td>{s.playedAt ? dateTime(s.playedAt) : shortDay(s.playedOn)}</td>
                  <td>{s.deviceName}</td>
                  {hidden && (
                    <td className="small">
                      {s.hiddenAt ? dateTime(s.hiddenAt) : ""}
                      {s.hiddenBy && <span className="muted block">por {s.hiddenBy}</span>}
                    </td>
                  )}
                  {canEdit && (
                    <td className="num">
                      <button
                        type="button"
                        className={
                          hidden ? "button button-small" : "button button-small button-danger"
                        }
                        disabled={busy !== null}
                        onClick={() => void toggle(s)}
                      >
                        {busy === s.id ? "…" : hidden ? "Reexibir" : "Ocultar"}
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {!hidden && data.length === 100 && (
        <p className="muted small">Mostrando as 100 maiores pontuações.</p>
      )}
    </>
  );
}
