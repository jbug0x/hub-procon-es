import { describe, expect, it } from "vitest";

import { errorText } from "./error-text";

describe("texto de erro para o log", () => {
  it("não leva consulta nem parâmetros (podem ter apelido)", () => {
    const err = new Error('Failed query: insert into "scores" values (?, ?)\nparams: abc,LUANA');
    const text = errorText(err);
    expect(text).toBe("Error: falha de consulta");
    expect(text).not.toContain("LUANA");
  });

  it("mensagem simples fica, curta e só a primeira linha", () => {
    expect(errorText(new TypeError("disco cheio\ndetalhe"))).toBe("TypeError: disco cheio");
    expect(errorText(new Error("x".repeat(200)))).toHaveLength("Error: ".length + 80);
    expect(errorText("qualquer coisa")).toBe("string");
  });
});
