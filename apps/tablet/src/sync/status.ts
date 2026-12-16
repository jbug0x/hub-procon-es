import type { SyncOutcome } from "./engine";

/** Texto discreto para o rodapé do hub. Nunca alarmante: sem rede é normal. */
export function syncStatusText(outcome: SyncOutcome | null, at: Date | null): string {
  if (!outcome || !at) return "Aguardando a primeira sincronização";
  const time = at.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  switch (outcome.status) {
    case "offline":
      return `Sem conexão com a API (última tentativa ${time}). Pontuações ficam guardadas no tablet.`;
    case "throttled":
      return `API ocupada às ${time}; tenta de novo em 1 minuto.`;
    case "error":
      return `Problema no tablet ao sincronizar (${time}). Pontuações ficam guardadas.`;
    case "unauthorized":
      return outcome.error === "tablet_desativado"
        ? "Este tablet foi desativado no painel. Fale com a TI do Procon-ES."
        : "A API não reconhece mais este tablet. Fale com a TI do Procon-ES para registrar de novo.";
    case "ok":
      return outcome.partial
        ? `Sincronizado em parte às ${time}; tenta de novo em 1 minuto.`
        : `Sincronizado às ${time}`;
  }
}
