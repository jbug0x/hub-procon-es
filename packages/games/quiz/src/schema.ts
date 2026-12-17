import { z } from "zod";

/**
 * Formato de uma pergunta do quiz (um item de `game_content.data`).
 * Pensado para tablet e para todas as idades: texto curto, sempre 4 alternativas (A–D),
 * e sempre uma explicação, mostrada depois da resposta (o jogo também ensina).
 */
export const QUESTION_MAX = 200;
export const OPTION_MAX = 90;
export const EXPLANATION_MAX = 280;
/** Sempre A, B, C e D (decisão do usuário em 2026-12-17). */
export const OPTION_COUNT = 4;

export const quizQuestionSchema = z
  .object({
    question: z.string().trim().min(5).max(QUESTION_MAX),
    options: z.array(z.string().trim().min(1).max(OPTION_MAX)).length(OPTION_COUNT),
    /** Índice da alternativa certa em `options`. */
    correct: z.int().min(0),
    explanation: z.string().trim().min(10).max(EXPLANATION_MAX),
  })
  .refine((q) => q.correct < q.options.length, {
    message: "A alternativa certa precisa ser uma das opções.",
    path: ["correct"],
  })
  .refine(
    (q) => new Set(q.options.map((o) => o.toLocaleLowerCase("pt-BR"))).size === q.options.length,
    { message: "As alternativas não podem se repetir.", path: ["options"] },
  );
export type QuizQuestion = z.infer<typeof quizQuestionSchema>;

/** Configuração do jogo (`games.config`). Nada por enquanto; campos novos sempre opcionais. */
export const quizConfigSchema = z.object({}).catchall(z.unknown());
export type QuizConfig = z.infer<typeof quizConfigSchema>;

/**
 * Lê o conteúdo vindo do banco local. Pergunta fora do formato (versão futura, erro de
 * cadastro) é ignorada sozinha, sem derrubar o jogo.
 */
export function parseQuestions(items: readonly unknown[]): QuizQuestion[] {
  return items.flatMap((item) => {
    const parsed = quizQuestionSchema.safeParse(item);
    return parsed.success ? [parsed.data] : [];
  });
}
