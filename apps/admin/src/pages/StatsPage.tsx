import { type AdminStats, adminStatsSchema } from "@hub/shared";
import { useState } from "react";

import { STATUS_LABELS } from "../labels";
import { useApi } from "../useApi";

const PRESETS = [7, 30, 90] as const;
const DAY_MS = 86_400_000;

/** Hoje no fuso do painel (YYYY-MM-DD). */
const today = () =>
  new Date(Date.now() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
const minusDays = (date: string, days: number) =>
  new Date(Date.parse(`${date}T00:00:00Z`) - days * DAY_MS).toISOString().slice(0, 10);
const shortDate = (date: string) => `${date.slice(8, 10)}/${date.slice(5, 7)}`;
const longDate = (date: string) => `${date.slice(8, 10)}/${date.slice(5, 7)}/${date.slice(0, 4)}`;
const dateTime = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
const n = (v: number) => v.toLocaleString("pt-BR");

/**
 * Estatísticas de uso (etapa 5): partidas por jogo, por tablet e por dia, e pontuações.
 * Só números: nenhum dado de pessoa (ADR 0004).
 */
export function StatsPage() {
  const [period, setPeriod] = useState(() => ({ from: minusDays(today(), 29), to: today() }));
  const { data, error } = useApi(
    `/admin/stats?from=${period.from}&to=${period.to}`,
    adminStatsSchema,
  );
  const days = Math.round((Date.parse(period.to) - Date.parse(period.from)) / DAY_MS) + 1;

  return (
    <section className="page">
      <h1 className="page-title">Estatísticas</h1>
      <div className="stats-filters">
        <div className="tabs" role="group" aria-label="Período">
          {PRESETS.map((p) => (
            <button
              key={p}
              type="button"
              className={days === p && period.to === today() ? "tab tab-active" : "tab"}
              onClick={() => setPeriod({ from: minusDays(today(), p - 1), to: today() })}
            >
              {p} dias
            </button>
          ))}
        </div>
        <label className="field stats-date">
          <span className="field-label">De</span>
          <input
            type="date"
            className="input"
            value={period.from}
            max={period.to}
            onChange={(e) => e.target.value && setPeriod({ ...period, from: e.target.value })}
          />
        </label>
        <label className="field stats-date">
          <span className="field-label">Até</span>
          <input
            type="date"
            className="input"
            value={period.to}
            min={period.from}
            max={today()}
            onChange={(e) => e.target.value && setPeriod({ ...period, to: e.target.value })}
          />
        </label>
      </div>
      {error && <p className="form-error">{error}</p>}
      {!data && !error && <p className="muted">Carregando…</p>}
      {data && <StatsView stats={data} />}
    </section>
  );
}

function StatsView({ stats }: { stats: AdminStats }) {
  const t = stats.totals;
  return (
    <>
      <div className="stat-tiles">
        <Tile label="Partidas iniciadas" value={t.started} />
        <Tile label="Partidas terminadas" value={t.finished} />
        <Tile
          label="Abandonadas"
          value={t.abandoned}
          hint={
            t.started ? `${Math.round((t.abandoned / t.started) * 100)}% das iniciadas` : undefined
          }
        />
        <Tile label="Apelidos salvos no ranking" value={t.scoresSaved} />
      </div>

      <div className="card">
        <h2 className="section-title">Partidas por dia</h2>
        <p className="muted small">
          Partidas iniciadas de {longDate(stats.from)} a {longDate(stats.to)}. Passe o mouse numa
          barra para ver o dia.
        </p>
        <DayChart days={stats.perDay} />
        <details className="stats-details">
          <summary>Ver os dias em tabela</summary>
          <table className="table">
            <thead>
              <tr>
                <th>Dia</th>
                <th className="num">Iniciadas</th>
                <th className="num">Terminadas</th>
              </tr>
            </thead>
            <tbody>
              {stats.perDay.map((d) => (
                <tr key={d.date}>
                  <td>{longDate(d.date)}</td>
                  <td className="num">{n(d.started)}</td>
                  <td className="num">{n(d.finished)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </div>

      <div className="card table-card">
        <h2 className="section-title table-title">Por jogo</h2>
        <table className="table">
          <thead>
            <tr>
              <th>Jogo</th>
              <th className="num">Iniciadas</th>
              <th className="num">Terminadas</th>
              <th className="num">Abandonadas</th>
              <th className="num">Apelidos salvos</th>
              <th className="num">Média de pontos</th>
              <th>Recorde</th>
            </tr>
          </thead>
          <tbody>
            {stats.perGame.map((g) => (
              <tr key={g.gameId}>
                <td>
                  <strong>{g.title}</strong>
                  {g.status !== "active" && (
                    <span className="muted small block">{STATUS_LABELS[g.status]}</span>
                  )}
                </td>
                <td className="num">{n(g.started)}</td>
                <td className="num">{n(g.finished)}</td>
                <td className="num">{n(g.abandoned)}</td>
                <td className="num">{n(g.scoresSaved)}</td>
                <td className="num">{g.averagePoints === null ? "—" : n(g.averagePoints)}</td>
                <td>
                  {g.record ? (
                    <>
                      <strong className="nickname">{g.record.nickname}</strong> ·{" "}
                      {n(g.record.points)}
                    </>
                  ) : (
                    "—"
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card table-card">
        <h2 className="section-title table-title">Por tablet</h2>
        <table className="table">
          <thead>
            <tr>
              <th>Tablet</th>
              <th className="num">Iniciadas</th>
              <th className="num">Terminadas</th>
              <th className="num">Abandonadas</th>
              <th>Última sincronização</th>
            </tr>
          </thead>
          <tbody>
            {stats.perDevice.length === 0 && (
              <tr>
                <td colSpan={5} className="muted">
                  Nenhum tablet registrado.
                </td>
              </tr>
            )}
            {stats.perDevice.map((d) => (
              <tr key={d.deviceId}>
                <td>
                  <strong>{d.name}</strong>
                  {!d.active && <span className="muted small block">Desativado</span>}
                </td>
                <td className="num">{n(d.started)}</td>
                <td className="num">{n(d.finished)}</td>
                <td className="num">{n(d.abandoned)}</td>
                <td>{d.lastSyncAt ? dateTime(d.lastSyncAt) : "Nunca sincronizou"}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="muted small table-note">
          Os números de cada tablet chegam na sincronização: um tablet fora da rede aparece com
          atraso.
        </p>
      </div>
    </>
  );
}

function Tile({ label, value, hint }: { label: string; value: number; hint?: string | undefined }) {
  return (
    <div className="card stat-tile">
      <span className="stat-value">{n(value)}</span>
      <span className="stat-label">{label}</span>
      {hint && <span className="muted small">{hint}</span>}
    </div>
  );
}

/** Barras finas, uma por dia (partidas iniciadas), com o detalhe do dia ao passar o mouse. */
function DayChart({ days }: { days: AdminStats["perDay"] }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 720;
  const H = 200;
  const top = 12;
  const bottom = 24;
  const left = 36;
  const plotW = W - left;
  const plotH = H - top - bottom;
  const max = Math.max(1, ...days.map((d) => d.started));
  const step = niceStep(max);
  const yMax = Math.ceil(max / step) * step;
  const slot = plotW / days.length;
  const barW = Math.max(2, Math.min(24, slot - 2));
  const y = (v: number) => top + plotH - (v / yMax) * plotH;
  const labelEvery = Math.ceil(days.length / 10);
  const active = hover === null ? null : days[hover];

  return (
    <div className="day-chart" onMouseLeave={() => setHover(null)}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Partidas iniciadas por dia">
        {Array.from({ length: yMax / step + 1 }, (_, i) => i * step).map((v) => (
          <g key={v}>
            <line x1={left} x2={W} y1={y(v)} y2={y(v)} className="chart-grid" />
            <text x={left - 6} y={y(v) + 4} className="chart-axis" textAnchor="end">
              {v}
            </text>
          </g>
        ))}
        {days.map((d, i) => {
          const x = left + i * slot + (slot - barW) / 2;
          const h = y(0) - y(d.started);
          return (
            <g key={d.date} onMouseEnter={() => setHover(i)}>
              {/* Área de toque maior que a barra. */}
              <rect x={left + i * slot} y={top} width={slot} height={plotH} fill="transparent" />
              {d.started > 0 && (
                <path
                  d={roundedTop(x, y(d.started), barW, h, Math.min(4, barW / 2, h))}
                  className={hover === i ? "chart-bar chart-bar-active" : "chart-bar"}
                />
              )}
              {i % labelEvery === 0 && (
                <text x={x + barW / 2} y={H - 6} className="chart-axis" textAnchor="middle">
                  {shortDate(d.date)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      {active && hover !== null && (
        <div
          className="chart-tooltip"
          style={{ left: `${((left + hover * slot + slot / 2) / W) * 100}%` }}
          role="status"
        >
          <strong>{longDate(active.date)}</strong>
          <span>{n(active.started)} iniciadas</span>
          <span>{n(active.finished)} terminadas</span>
        </div>
      )}
    </div>
  );
}

/** Barra com os cantos de cima arredondados, presa à base. */
function roundedTop(x: number, y: number, w: number, h: number, r: number) {
  return `M${x},${y + h} V${y + r} Q${x},${y} ${x + r},${y} H${x + w - r} Q${x + w},${y} ${x + w},${y + r} V${y + h} Z`;
}

function niceStep(max: number) {
  const raw = max / 4;
  const pow = 10 ** Math.floor(Math.log10(Math.max(raw, 1)));
  const n1 = raw / pow;
  return Math.max(1, (n1 <= 1 ? 1 : n1 <= 2 ? 2 : n1 <= 5 ? 5 : 10) * pow);
}
