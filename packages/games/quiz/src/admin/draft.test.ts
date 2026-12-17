import { describe, expect, it } from "vitest";

import { checkDraft, emptyDraft, toDraft } from "./draft";

const good = {
  question: "Quantos dias para desistir de compra pela internet?",
  options: ["3 dias", "7 dias", "15 dias", "30 dias"],
  correct: 1,
  explanation: "O CDC (art. 49) garante 7 dias para compras fora da loja.",
};

describe("rascunho de pergunta no painel", () => {
  it("pergunta completa passa e sai sem espaços sobrando", () => {
    const r = checkDraft({ ...good, question: `  ${good.question}  ` });
    expect(r).toEqual({ ok: true, value: good });
  });

  it("rascunho vazio aponta todos os campos em português", () => {
    const r = checkDraft(emptyDraft());
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.errors.question).toMatch(/Escreva a pergunta/);
      expect(r.errors.options).toBe("Preencha a alternativa A.");
      expect(r.errors.correct).toMatch(/Marque/);
      expect(r.errors.explanation).toMatch(/explicação/);
    }
  });

  it.each([
    [{ options: ["3 dias", "7 dias", "", "30 dias"] }, "options", "Preencha a alternativa C."],
    [
      { options: ["3 dias", "7 dias", "7 DIAS", "30 dias"] },
      "options",
      "A alternativa C repete outra.",
    ],
    [{ correct: null }, "correct", "Marque qual alternativa é a certa."],
    [{ question: "x".repeat(201) }, "question", "A pergunta passa de 200 caracteres."],
  ])("%o", (change, field, msg) => {
    const r = checkDraft({ ...good, ...change });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors[field as keyof typeof r.errors]).toBe(msg);
  });

  it("pergunta salva vira rascunho para editar", () => {
    expect(toDraft(good)).toEqual(good);
    expect(toDraft({ qualquer: 1 })).toEqual(emptyDraft());
  });
});
