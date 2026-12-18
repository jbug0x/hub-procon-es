import { describe, expect, it } from "vitest";

import { actionText, changes, subject, valueText } from "./audit-text";

describe("textos da auditoria", () => {
  it("ação conhecida vira frase; desconhecida fica legível", () => {
    expect(actionText("ocultar_pontuacao")).toBe("Ocultou uma pontuação do ranking");
    expect(actionText("mudar_estado_jogo")).toBe("Mudou o estado de um jogo");
    expect(actionText("acao_nova")).toBe("acao nova");
  });

  it("mostra só os campos que mudaram, sem os técnicos", () => {
    expect(
      changes(
        { title: "A", status: "hidden", version: 1, active: true },
        { title: "A", status: "active", version: 2, active: true },
      ),
    ).toEqual([{ key: "status", before: "hidden", after: "active" }]);
    expect(changes(null, { name: "Tablet 1" })).toEqual([
      { key: "name", before: undefined, after: "Tablet 1" },
    ]);
  });

  it("valores em português e nome do item afetado", () => {
    expect(valueText("archived")).toBe("Arquivado");
    expect(valueText(false)).toBe("Não");
    expect(valueText(null)).toBe("—");
    expect(subject(null, { deviceName: "Recepção" })).toBe("Recepção");
    expect(subject({ data: { question: "O que é?" } }, null)).toBe("O que é?");
    expect(subject(null, null)).toBeNull();
  });
});
