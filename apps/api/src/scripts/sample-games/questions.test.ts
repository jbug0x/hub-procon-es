import { quizQuestionSchema } from "@hub/game-quiz/schema";
import { describe, expect, it } from "vitest";

import { SAMPLE_QUESTIONS } from "./questions";

describe("perguntas de exemplo", () => {
  it.each(Object.entries(SAMPLE_QUESTIONS))("%s: 30 perguntas no formato do quiz", (_, list) => {
    expect(list).toHaveLength(30);
    for (const q of list) expect(quizQuestionSchema.safeParse(q).error?.issues).toBeUndefined();
  });
});
