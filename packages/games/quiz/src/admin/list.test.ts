import { describe, expect, it } from "vitest";

import { filterItems, normalizeText, pageOf } from "./list";

const q = (question: string, options = ["a", "b", "c", "d"], explanation = "explicação") => ({
  data: { question, options, correct: 0, explanation },
});

describe("lista de perguntas do painel", () => {
  const items = [
    q("Qual é o prazo de garantia legal?"),
    q("Preço na prateleira menor que no caixa?", ["O menor preço", "b", "c", "d"]),
    q("Compra pela internet", ["a", "b", "c", "d"], "Direito de arrependimento em 7 dias"),
  ];

  it("busca sem acento e sem diferenciar maiúsculas", () => {
    expect(normalizeText("  Preço ÁGIL ")).toBe("preco agil");
    expect(filterItems(items, "GARANTIA").map((r) => r.number)).toEqual([1]);
    expect(filterItems(items, "preco").map((r) => r.number)).toEqual([2]);
  });

  it("procura também nas alternativas e na explicação, com todas as palavras", () => {
    expect(filterItems(items, "menor preço").map((r) => r.number)).toEqual([2]);
    expect(filterItems(items, "arrependimento").map((r) => r.number)).toEqual([3]);
    expect(filterItems(items, "arrependimento garantia")).toEqual([]);
  });

  it("busca vazia devolve tudo, numerado", () => {
    expect(filterItems(items, "  ").map((r) => r.number)).toEqual([1, 2, 3]);
  });

  it("pagina e corrige página fora do intervalo", () => {
    const list = Array.from({ length: 60 }, (_, i) => i);
    expect(pageOf(list, 1)).toMatchObject({ page: 1, pages: 3 });
    expect(pageOf(list, 3).rows).toEqual([50, 51, 52, 53, 54, 55, 56, 57, 58, 59]);
    expect(pageOf(list, 9).page).toBe(3);
    expect(pageOf([], 1)).toEqual({ rows: [], page: 1, pages: 1 });
  });
});
