import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    globalSetup: ["./src/test/global-setup.ts"],
    // Todos os testes usam o mesmo banco: um arquivo por vez.
    fileParallelism: false,
    // Ordem aleatória: pega teste que depende de outro ter rodado antes.
    sequence: { shuffle: true },
  },
});
