import { describe, expect, it } from "vitest";

import { parseQuestions, quizQuestionSchema } from "./schema";

const ok = {
  question: "Qual é o prazo para desistir de uma compra feita pela internet?",
  options: ["3 dias", "7 dias", "30 dias", "90 dias"],
  correct: 1,
  explanation:
    "O Código de Defesa do Consumidor dá 7 dias para desistir de compras feitas fora da loja.",
};

describe("pergunta do quiz", () => {
  it("aceita uma pergunta válida", () => {
    expect(quizQuestionSchema.parse(ok)).toEqual(ok);
  });

  it.each([
    ["uma alternativa só", { ...ok, options: ["7 dias"], correct: 0 }],
    ["três alternativas", { ...ok, options: ["3 dias", "7 dias", "30 dias"] }],
    ["cinco alternativas", { ...ok, options: ["1", "2", "3", "4", "5"] }],
    ["certa fora das opções", { ...ok, correct: 4 }],
    [
      "alternativas repetidas",
      { ...ok, options: ["7 dias", "7 DIAS", "1 dia", "2 dias"], correct: 0 },
    ],
    ["sem explicação", { ...ok, explanation: "" }],
    ["pergunta vazia", { ...ok, question: "  " }],
    ["certa negativa", { ...ok, correct: -1 }],
  ])("recusa: %s", (_, value) => {
    expect(quizQuestionSchema.safeParse(value).success).toBe(false);
  });

  it("parseQuestions ignora o que estiver fora do formato", () => {
    expect(parseQuestions([ok, { pergunta: "formato futuro" }, null, ok])).toEqual([ok, ok]);
  });
});
