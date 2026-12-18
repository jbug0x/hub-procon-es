import { type AdminServerStatus, adminServerStatusSchema } from "@hub/shared";
import { useCallback, useEffect, useState } from "react";

import { api } from "../api";

const n = (v: number, digits = 0) =>
  v.toLocaleString("pt-BR", { minimumFractionDigits: digits, maximumFractionDigits: digits });

/** Bytes em KB, MB ou GB (base 1024), com vírgula. */
export function formatBytes(bytes: number): string {
  const units = ["bytes", "KB", "MB", "GB", "TB"];
  let value = bytes;
  let i = 0;
  while (value >= 1024 && i < units.length - 1) {
    value /= 1024;
    i++;
  }
  return `${n(value, i === 0 || value >= 100 ? 0 : 1)} ${units[i]}`;
}

/** "3 dias e 4 h", "2 h e 10 min", "5 min". */
export function formatDuration(seconds: number): string {
  const min = Math.floor(seconds / 60);
  const h = Math.floor(min / 60);
  const d = Math.floor(h / 24);
  if (d > 0) return `${d} ${d === 1 ? "dia" : "dias"} e ${h % 24} h`;
  if (h > 0) return `${h} h e ${min % 60} min`;
  return `${Math.max(min, 0)} min`;
}

const dateTime = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });

const STATE: Record<string, string> = {
  running: "Rodando",
  exited: "Parado",
  restarting: "Reiniciando",
  paused: "Pausado",
  created: "Criado",
  dead: "Morto",
};
const HEALTH: Record<string, string> = {
  healthy: "Saudável",
  unhealthy: "Com problema",
  starting: "Iniciando",
};
const SERVICE: Record<string, string> = {
  api: "API e painel",
  postgres: "Banco de dados",
  migrate: "Migrations",
};

/** Servidor (só admin, ADR 0012): recursos, serviços, backups e atualizações. Só leitura. */
export function ServerPage() {
  const [data, setData] = useState<AdminServerStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const r = await api("/admin/server", adminServerStatusSchema);
    setLoading(false);
    if (!r.ok) return setError(r.message);
    setError(null);
    setData(r.data);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <section className="page">
      <div className="page-head">
        <h1 className="page-title">Servidor</h1>
        <button type="button" className="button" disabled={loading} onClick={() => void load()}>
          {loading ? "Atualizando…" : "Atualizar"}
        </button>
      </div>
      <p className="muted">
        Situação do servidor do Hub. Um script no próprio servidor coleta estes dados a cada 5
        minutos.
      </p>
      {error && <p className="form-error">{error}</p>}
      {data && !data.available && (
        <div className="card">
          <p>{data.reason}</p>
          <p className="muted">
            Tamanho do banco de dados: {formatBytes(data.database.sizeBytes)}.
          </p>
        </div>
      )}
      {data?.available && <ServerDetails data={data} />}
    </section>
  );
}

function ServerDetails({ data }: { data: Extract<AdminServerStatus, { available: true }> }) {
  const s = data.status;
  const diskUsed = s.disk.totalBytes - s.disk.freeBytes;
  const diskPct = diskUsed / Math.max(s.disk.totalBytes, 1);
  const memUsed = s.memory.totalBytes - s.memory.availableBytes;
  const memPct = memUsed / Math.max(s.memory.totalBytes, 1);
  const latest = s.backups.latest;

  return (
    <>
      <p className="muted small">
        {s.hostname} · coletado há {formatDuration(data.ageSeconds)} ({dateTime(s.collectedAt)})
      </p>

      {data.alerts.length === 0 ? (
        <div className="server-ok" role="status">
          <strong>Tudo certo.</strong> Nenhum alerta no momento.
        </div>
      ) : (
        <ul className="server-alerts" aria-label="Alertas">
          {data.alerts.map((a) => (
            <li key={a.message} className={`server-alert server-alert-${a.level}`}>
              <strong>{a.level === "grave" ? "Grave:" : "Aviso:"}</strong> {a.message}
            </li>
          ))}
        </ul>
      )}

      <div className="stat-tiles">
        <Tile
          label="Disco usado"
          value={`${n(diskPct * 100)}%`}
          hint={`${formatBytes(s.disk.freeBytes)} livres de ${formatBytes(s.disk.totalBytes)}`}
          meter={diskPct}
        />
        <Tile
          label="Memória em uso"
          value={`${n(memPct * 100)}%`}
          hint={`${formatBytes(s.memory.availableBytes)} livres de ${formatBytes(s.memory.totalBytes)}`}
          meter={memPct}
        />
        <Tile
          label="Carga da CPU"
          value={n(s.load[0], 2)}
          hint={`${s.cpus} ${s.cpus === 1 ? "núcleo" : "núcleos"} · 15 min: ${n(s.load[2], 2)}`}
        />
        <Tile label="Banco de dados" value={formatBytes(data.database.sizeBytes)} />
        <Tile label="Ligado há" value={formatDuration(s.uptimeSeconds)} />
      </div>

      <div className="card table-card">
        <h2 className="table-title">Serviços</h2>
        <table className="table">
          <thead>
            <tr>
              <th>Serviço</th>
              <th>Estado</th>
              <th>Saúde</th>
              <th>Versão</th>
            </tr>
          </thead>
          <tbody>
            {s.containers.map((c) => (
              <tr key={c.service}>
                <td>{SERVICE[c.service] ?? c.service}</td>
                <td>
                  {c.service === "migrate" && c.state === "exited"
                    ? c.exitCode === 0
                      ? "Concluídas"
                      : `Falharam (código ${c.exitCode ?? "?"})`
                    : (STATE[c.state] ?? c.state)}
                </td>
                <td>{c.health ? (HEALTH[c.health] ?? c.health) : "—"}</td>
                <td className="mono">{c.image.split(":")[1] ?? c.image}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="server-cards">
        <div className="card">
          <h2 className="section-title">Backups</h2>
          {latest ? (
            <dl className="server-facts">
              <dt>Último</dt>
              <dd>{dateTime(latest.at)}</dd>
              <dt>Banco</dt>
              <dd>{formatBytes(latest.dbBytes)}</dd>
              <dt>Imagens</dt>
              <dd>{formatBytes(latest.imagesBytes)}</dd>
              <dt>Guardados</dt>
              <dd>
                {s.backups.count} ({formatBytes(s.backups.totalBytes)})
              </dd>
            </dl>
          ) : (
            <p className="muted">Nenhum backup no servidor ainda.</p>
          )}
          <p className="muted small">
            Ficam só no próprio servidor (14 dias). A cópia para fora ainda será combinada com a
            Prodest.
          </p>
        </div>
        <div className="card">
          <h2 className="section-title">Sistema</h2>
          <dl className="server-facts">
            <dt>Sistema</dt>
            <dd>{s.os}</dd>
            <dt>Kernel</dt>
            <dd className="mono">{s.kernel}</dd>
            <dt>Atualizações</dt>
            <dd>
              {s.updates.total === 0
                ? "Nenhuma pendente"
                : `${s.updates.total} pendentes (${s.updates.security} de segurança)`}
            </dd>
            <dt>Reinício</dt>
            <dd>{s.updates.rebootRequired ? "Pendente" : "Não precisa"}</dd>
          </dl>
          <p className="muted small">
            {s.updates.checkedAt
              ? `Atualizações conferidas em ${dateTime(s.updates.checkedAt)}. As de segurança são instaladas sozinhas.`
              : "Atualizações ainda não conferidas."}
          </p>
        </div>
      </div>
    </>
  );
}

function Tile({
  label,
  value,
  hint,
  meter,
}: {
  label: string;
  value: string;
  hint?: string;
  meter?: number;
}) {
  return (
    <div className="card stat-tile">
      <span className="stat-value">{value}</span>
      <span className="stat-label">{label}</span>
      {meter !== undefined && (
        <span className="meter" aria-hidden="true">
          <span
            className={meter >= 0.85 ? "meter-fill meter-high" : "meter-fill"}
            style={{ width: `${Math.min(Math.max(meter, 0), 1) * 100}%` }}
          />
        </span>
      )}
      {hint && <span className="muted small">{hint}</span>}
    </div>
  );
}
