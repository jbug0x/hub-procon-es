import { type AdminStats, STATS_MAX_DAYS, STATS_TIMEZONE } from "@hub/shared";
import { and, asc, count, gte, isNull, lt, sql, type SQL } from "drizzle-orm";
import type { PgColumn } from "drizzle-orm/pg-core";
import { z } from "zod";

import type { Database } from "../db/client";
import { devices, games, playEvents, scores } from "../db/schema";
import { HttpError } from "../errors";

const DAY_MS = 86_400_000;
const STATS_DEFAULT_DAYS = 30;

/** Data local (YYYY-MM-DD) no fuso das estatísticas. */
export function localDate(at: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: STATS_TIMEZONE }).format(at);
}

const addDays = (date: string, days: number) =>
  new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS) + 1;

/** Período pedido; sem datas, os últimos 30 dias até hoje. */
export function resolvePeriod(
  q: { from?: string | undefined; to?: string | undefined },
  now: Date,
) {
  const to = q.to ?? (q.from ? addDays(q.from, STATS_DEFAULT_DAYS - 1) : localDate(now));
  const from = q.from ?? addDays(to, -(STATS_DEFAULT_DAYS - 1));
  if (daysBetween(from, to) > STATS_MAX_DAYS)
    throw new HttpError(400, "periodo_longo", `Escolha um período de até ${STATS_MAX_DAYS} dias.`);
  return { from, to };
}

const int = (s: SQL) => s.mapWith(Number);

/**
 * Números de uso no período (datas locais, inclusive). Só contagens: nenhum dado de pessoa.
 * Abandonadas = iniciadas que não terminaram (sair no meio não grava `finished`).
 */
export async function statsFor(
  db: Database,
  query: { from?: string | undefined; to?: string | undefined },
  now = new Date(),
): Promise<AdminStats> {
  const { from, to } = resolvePeriod(query, now);
  const start = sql`(${from}::date::timestamp at time zone ${STATS_TIMEZONE})`;
  const end = sql`((${to}::date + 1)::timestamp at time zone ${STATS_TIMEZONE})`;
  const inPeriod = (col: PgColumn) => and(gte(col, start), lt(col, end));
  const usage = {
    started: int(sql`count(*) filter (where ${playEvents.kind} = 'started')`),
    finished: int(sql`count(*) filter (where ${playEvents.kind} = 'finished')`),
  };

  const [gameRows, deviceRows, eventsByGame, eventsByDevice, scoresByGame, records, days] =
    await Promise.all([
      db
        .select({ id: games.id, title: games.title, status: games.status })
        .from(games)
        .orderBy(asc(games.sortOrder), asc(games.title)),
      db
        .select({
          id: devices.id,
          name: devices.name,
          active: devices.active,
          lastSyncAt: devices.lastSyncAt,
        })
        .from(devices)
        .orderBy(asc(devices.name)),
      db
        .select({ gameId: playEvents.gameId, ...usage })
        .from(playEvents)
        .where(inPeriod(playEvents.at))
        .groupBy(playEvents.gameId),
      db
        .select({ deviceId: playEvents.deviceId, ...usage })
        .from(playEvents)
        .where(inPeriod(playEvents.at))
        .groupBy(playEvents.deviceId),
      db
        .select({
          gameId: scores.gameId,
          saved: count(),
          average: sql<number | null>`avg(${scores.points})`.mapWith((v) =>
            v === null ? null : Number(v),
          ),
        })
        .from(scores)
        .where(inPeriod(scores.playedAt))
        .groupBy(scores.gameId),
      db
        .selectDistinctOn([scores.gameId], {
          gameId: scores.gameId,
          points: scores.points,
          nickname: scores.nickname,
        })
        .from(scores)
        .where(and(inPeriod(scores.playedAt), isNull(scores.hiddenAt)))
        .orderBy(scores.gameId, sql`${scores.points} desc`, asc(scores.playedAt)),
      db.execute(sql`
        with ev as (
          select (${playEvents.at} at time zone ${STATS_TIMEZONE})::date as day, ${playEvents.kind} as kind
          from ${playEvents}
          where ${playEvents.at} >= ${start} and ${playEvents.at} < ${end}
        )
        select to_char(d, 'YYYY-MM-DD') as date,
               count(ev.kind) filter (where ev.kind = 'started')::int as started,
               count(ev.kind) filter (where ev.kind = 'finished')::int as finished
        from generate_series(${from}::date, ${to}::date, interval '1 day') as d
        left join ev on ev.day = d::date
        group by d
        order by d`),
    ]);

  const withAbandoned = (u?: { started: number; finished: number }) => {
    const started = u?.started ?? 0;
    const finished = u?.finished ?? 0;
    return { started, finished, abandoned: Math.max(started - finished, 0) };
  };
  const byId = <T, K extends keyof T>(rows: T[], key: K) =>
    new Map(rows.map((r) => [r[key], r] as const));
  const evGame = byId(eventsByGame, "gameId");
  const evDevice = byId(eventsByDevice, "deviceId");
  const scGame = byId(scoresByGame, "gameId");
  const recGame = byId(records, "gameId");

  const perGame = gameRows
    .map((g) => {
      const sc = scGame.get(g.id);
      const rec = recGame.get(g.id);
      return {
        gameId: g.id,
        title: g.title,
        status: g.status,
        ...withAbandoned(evGame.get(g.id)),
        scoresSaved: sc?.saved ?? 0,
        averagePoints: sc?.average === null || !sc ? null : Math.round(sc.average * 10) / 10,
        record: rec ? { points: rec.points, nickname: rec.nickname } : null,
      };
    })
    // Arquivado sem uso no período não interessa.
    .filter((g) => g.status !== "archived" || g.started > 0 || g.scoresSaved > 0);

  const perDevice = deviceRows
    .map((d) => ({
      deviceId: d.id,
      name: d.name,
      active: d.active,
      lastSyncAt: d.lastSyncAt?.toISOString() ?? null,
      ...withAbandoned(evDevice.get(d.id)),
    }))
    .filter((d) => d.active || d.started > 0);

  const perDay = z
    .array(z.object({ date: z.string(), started: z.number(), finished: z.number() }))
    .parse(days.rows);
  const totals = perGame.reduce(
    (t, g) => ({
      started: t.started + g.started,
      finished: t.finished + g.finished,
      abandoned: t.abandoned + g.abandoned,
      scoresSaved: t.scoresSaved + g.scoresSaved,
    }),
    { started: 0, finished: 0, abandoned: 0, scoresSaved: 0 },
  );

  return { from, to, totals, perGame, perDevice, perDay };
}
