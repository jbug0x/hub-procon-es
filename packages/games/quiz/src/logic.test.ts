import { describe, expect, it } from "vitest";

import { createQuizRun } from "./logic";

/** Sequência fixa de "aleatórios" para o teste ser repetível. */
function seq(values: number[]) {
  let i = 0;
  return () => values[i++ % values.length] as number;
}

describe("partida do quiz (fliperama)", () => {
  it("cada acerto vale 1 ponto e o primeiro erro termina", () => {
    const run = createQuizRun(["a", "b", "c"], seq([0.1, 0.5, 0.9]));
    run.answer(true);
    run.next();
    run.answer(true);
    run.next();
    expect(run.points).toBe(2);
    expect(run.over).toBe(false);
    run.answer(false);
    expect(run.over).toBe(true);
    expect(run.points).toBe(2);
    run.answer(true);
    expect(run.points).toBe(2);
  });

  it("não repete pergunta até acabar o banco, nem a última logo depois de reembaralhar", () => {
    const run = createQuizRun(["a", "b", "c", "d"], seq([0.3, 0.7, 0.2, 0.9, 0.5]));
    const seen: string[] = [];
    for (let i = 0; i < 12; i++) {
      seen.push(run.question);
      run.answer(true);
      run.next();
    }
    for (let round = 0; round < 3; round++) {
      expect(new Set(seen.slice(round * 4, round * 4 + 4)).size).toBe(4);
    }
    for (let i = 1; i < seen.length; i++) expect(seen[i]).not.toBe(seen[i - 1]);
  });

  it("banco de uma pergunta só funciona (repete a mesma)", () => {
    const run = createQuizRun(["única"]);
    run.answer(true);
    run.next();
    expect(run.question).toBe("única");
  });

  it("quiz sem perguntas é erro de quem chamou", () => {
    expect(() => createQuizRun([])).toThrow();
  });
});
