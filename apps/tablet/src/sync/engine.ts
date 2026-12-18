import {
  healthResponseSchema,
  syncBatchResponseSchema,
  syncContentResponseSchema,
} from "@hub/shared";

import type { ApiClient, ApiResult } from "../api/client";
import type { Store } from "../db/client";
import {
  applyContent,
  markAssetDownloaded,
  markAssetFailed,
  type MissingAsset,
  missingAssets,
} from "../db/content";
import { logSync } from "../db/log";
import { contentVersion, ServerChangedError, serverEpoch } from "../db/meta";
import { applyEventResult, applyScoreResult, pendingEvents, pendingScores } from "../db/queue";
import { errorText } from "./error-text";

/** Onde as imagens ficam no tablet (nome do arquivo = hash). */
export interface AssetFiles {
  /** Grava de forma atômica: ou o arquivo completo, ou nenhum. */
  write(sha256: string, bytes: Uint8Array): Promise<void>;
}

export interface SyncDeps {
  store: Store;
  /** Cliente já com o token do tablet. */
  api: ApiClient;
  files: AssetFiles;
  sha256Bytes: (bytes: Uint8Array) => Promise<string>;
  now: () => Date;
}

export type SyncOutcome =
  /** API não respondeu: fora da rede do Procon. Normal; nada a fazer. */
  | { status: "offline" }
  /** API pediu para esperar (limite de requisições). Tenta na próxima rodada. */
  | { status: "throttled" }
  /** 401 (token inválido) ou 403 (tablet desativado no painel). */
  | { status: "unauthorized"; error: string }
  /** Erro no próprio tablet (banco, disco). Detalhe no log local. */
  | { status: "error" }
  | {
      status: "ok";
      scores: { accepted: number; rejected: number };
      events: { accepted: number; rejected: number };
      contentVersion: number;
      assets: { downloaded: number; pending: number };
      /** Algo deu errado numa parte (registrado no log local); o resto seguiu. */
      partial: boolean;
    };

/**
 * Orçamento por rodada: 1 + 5 + 5 + 1 + 20 = 32 requisições no pior caso. Com no mínimo
 * 20 s entre rodadas (ver scheduler), fica abaixo do limite da API (120/min por tablet)
 * e sobra espaço para o ranking geral.
 */
export const MAX_BATCHES_PER_RUN = 5;
export const MAX_ASSETS_PER_RUN = 20;

/** Espera antes de tentar de novo uma imagem que falhou: 1, 2, 4… minutos, até 6 h. */
export function assetRetryDelayMs(attempts: number): number {
  if (attempts <= 0) return 0;
  return Math.min(60_000 * 2 ** (attempts - 1), 6 * 60 * 60_000);
}

export function assetsDue(missing: readonly MissingAsset[], now: Date): MissingAsset[] {
  return missing.filter(
    (a) =>
      !a.lastAttemptAt ||
      now.getTime() - Date.parse(a.lastAttemptAt) >= assetRetryDelayMs(a.attempts),
  );
}

type Stopped = Extract<SyncOutcome, { status: "offline" | "throttled" | "unauthorized" }>;

class Stop extends Error {
  constructor(readonly outcome: Stopped) {
    super(outcome.status);
  }
}

type Failure = Exclude<ApiResult<unknown>, { ok: true }>;

/** Erros que encerram a rodada inteira: sem rede, limite de requisições ou sem acesso. */
function stopIfFatal(res: Failure): void {
  if (res.kind === "offline") throw new Stop({ status: "offline" });
  if (res.kind !== "http") return;
  if (res.status === 429) throw new Stop({ status: "throttled" });
  if (res.status === 401 || res.status === 403) {
    throw new Stop({ status: "unauthorized", error: res.error });
  }
}

const describe = (res: Failure) =>
  res.kind === "http" ? `HTTP ${res.status} ${res.error}` : res.kind;

/**
 * Uma rodada de sincronização. Nunca lança erro e nunca mostra nada na tela: falhas vão
 * para o log local. Ordem: confere a rede, envia a fila (pontuações, eventos), baixa o
 * conteúdo novo e, por fim, as imagens que faltam.
 */
export async function syncOnce(deps: SyncDeps): Promise<SyncOutcome> {
  const { store, api, now } = deps;
  const log = (level: "info" | "warn" | "error", message: string) =>
    logSync(store, level, message, now()).catch(() => undefined);
  let partial = false;

  try {
    // Servidor trocado no meio da rodada: nada desta rodada é gravado (ver `serverEpoch`).
    const epoch = await store.read((db) => serverEpoch(db));
    const health = await api.get("/health", healthResponseSchema);
    if (!health.ok) {
      stopIfFatal(health);
      return { status: "offline" };
    }

    // Fila: lotes de até 200, das mais antigas para as mais novas.
    const scores = { accepted: 0, rejected: 0 };
    for (let i = 0; i < MAX_BATCHES_PER_RUN; i++) {
      const batch = await store.read((db) => pendingScores(db));
      if (batch.length === 0) break;
      const res = await api.post("/sync/scores", syncBatchResponseSchema, { scores: batch });
      if (!res.ok) {
        stopIfFatal(res);
        partial = true;
        await log("error", `Envio de pontuações falhou: ${describe(res)}`);
        break;
      }
      const ids = batch.map((s) => s.id);
      const applied = await applyScoreResult(store, ids, res.data, now(), epoch);
      scores.accepted += applied.accepted;
      scores.rejected += applied.rejected;
      const reasons = res.data.rejected.map((r) => r.reason);
      if (reasons.length) await log("warn", `Pontuações recusadas: ${reasons.join(", ")}`);
      // Nenhum item confirmado: não adianta reenviar o mesmo lote agora.
      if (applied.accepted + applied.rejected === 0) break;
    }

    const events = { accepted: 0, rejected: 0 };
    for (let i = 0; i < MAX_BATCHES_PER_RUN; i++) {
      const batch = await store.read((db) => pendingEvents(db));
      if (batch.length === 0) break;
      const res = await api.post("/sync/events", syncBatchResponseSchema, { events: batch });
      if (!res.ok) {
        stopIfFatal(res);
        partial = true;
        await log("error", `Envio de eventos falhou: ${describe(res)}`);
        break;
      }
      const ids = batch.map((e) => e.id);
      const applied = await applyEventResult(store, ids, res.data, epoch);
      events.accepted += applied.accepted;
      events.rejected += applied.rejected;
      if (applied.accepted + applied.rejected === 0) break;
    }

    // Conteúdo: só o que mudou depois da versão local.
    const since = await store.read((db) => contentVersion(db));
    const content = await api.get(`/sync/content?since=${since}`, syncContentResponseSchema);
    if (content.ok) {
      await applyContent(store, content.data, epoch);
      if (content.data.reset) {
        await log("warn", `Conteúdo substituído (reset): v${since} → v${content.data.version}`);
      }
    } else {
      stopIfFatal(content);
      partial = true;
      await log("error", `Download do conteúdo falhou: ${describe(content)}`);
    }

    // Imagens: as menos tentadas primeiro; quem falhou espera mais a cada vez.
    let downloaded = 0;
    const missing = await store.read((db) => missingAssets(db));
    for (const asset of assetsDue(missing, now()).slice(0, MAX_ASSETS_PER_RUN)) {
      const short = asset.sha256.slice(0, 12);
      const res = await api.getBytes(`/assets/${asset.sha256}`);
      if (!res.ok) {
        stopIfFatal(res);
        partial = true;
        await markAssetFailed(store, asset.sha256, now());
        await log("warn", `Imagem ${short} não baixada: ${describe(res)}`);
        continue;
      }
      if (res.data.length !== asset.size || (await deps.sha256Bytes(res.data)) !== asset.sha256) {
        partial = true;
        await markAssetFailed(store, asset.sha256, now());
        await log("error", `Imagem ${short} chegou corrompida (tamanho ou hash diferente)`);
        continue;
      }
      try {
        await deps.files.write(asset.sha256, res.data);
      } catch (err) {
        partial = true;
        await markAssetFailed(store, asset.sha256, now());
        await log("error", `Imagem ${short} não gravada no tablet: ${errorText(err)}`);
        continue;
      }
      await markAssetDownloaded(store, asset.sha256, now());
      downloaded++;
    }

    return {
      status: "ok",
      scores,
      events,
      contentVersion: await store.read((db) => contentVersion(db)),
      assets: { downloaded, pending: missing.length - downloaded },
      partial,
    };
  } catch (err) {
    if (err instanceof ServerChangedError) {
      await log("info", "Servidor trocado durante a sincronização: rodada descartada");
      return { status: "error" };
    }
    if (err instanceof Stop) {
      if (err.outcome.status === "unauthorized") {
        await log("error", `API recusou o tablet: ${err.outcome.error}`);
      }
      if (err.outcome.status === "throttled") {
        await log("warn", "API pediu para esperar (limite de requisições)");
      }
      return err.outcome;
    }
    await log("error", `Erro no tablet durante a sincronização: ${errorText(err)}`);
    return { status: "error" };
  }
}
