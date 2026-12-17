import {
  EXPLANATION_MAX,
  OPTION_COUNT,
  OPTION_MAX,
  QUESTION_MAX,
  type QuizQuestion,
  quizQuestionSchema,
} from "../schema";

/** Rascunho do formulário (texto livre enquanto a pessoa digita). */
export interface QuizDraft {
  question: string;
  options: string[];
  correct: number | null;
  explanation: string;
}

export type DraftErrors = Partial<
  Record<"question" | "options" | "correct" | "explanation", string>
>;

export const LETTERS = ["A", "B", "C", "D"] as const;

export const emptyDraft = (): QuizDraft => ({
  question: "",
  options: Array.from({ length: OPTION_COUNT }, () => ""),
  correct: null,
  explanation: "",
});

/** Pergunta salva → rascunho. Item fora do formato vira rascunho vazio com o que der. */
export function toDraft(data: unknown): QuizDraft {
  const parsed = quizQuestionSchema.safeParse(data);
  if (!parsed.success) return emptyDraft();
  const q = parsed.data;
  return {
    question: q.question,
    options: [...q.options],
    correct: q.correct,
    explanation: q.explanation,
  };
}

/**
 * Confere o rascunho com mensagens em português, campo a campo (o schema do quiz é a
 * regra final, e a API confere de novo). Sem erros, devolve a pergunta pronta.
 */
export function checkDraft(
  d: QuizDraft,
): { ok: true; value: QuizQuestion } | { ok: false; errors: DraftErrors } {
  const errors: DraftErrors = {};
  const question = d.question.trim();
  const options = d.options.map((o) => o.trim());
  const explanation = d.explanation.trim();

  if (question.length < 5) errors.question = "Escreva a pergunta (pelo menos 5 letras).";
  else if (question.length > QUESTION_MAX)
    errors.question = `A pergunta passa de ${QUESTION_MAX} caracteres.`;

  const empty = options.findIndex((o) => o.length === 0);
  const long = options.findIndex((o) => o.length > OPTION_MAX);
  const seen = options.map((o) => o.toLocaleLowerCase("pt-BR"));
  const dup = seen.findIndex((o, i) => o.length > 0 && seen.indexOf(o) !== i);
  if (empty >= 0) errors.options = `Preencha a alternativa ${LETTERS[empty]}.`;
  else if (long >= 0)
    errors.options = `A alternativa ${LETTERS[long]} passa de ${OPTION_MAX} caracteres.`;
  else if (dup >= 0) errors.options = `A alternativa ${LETTERS[dup]} repete outra.`;

  if (d.correct === null || d.correct < 0 || d.correct >= OPTION_COUNT)
    errors.correct = "Marque qual alternativa é a certa.";

  if (explanation.length < 10)
    errors.explanation =
      "Escreva a explicação (pelo menos 10 letras): ela ensina depois da resposta.";
  else if (explanation.length > EXPLANATION_MAX)
    errors.explanation = `A explicação passa de ${EXPLANATION_MAX} caracteres.`;

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  const parsed = quizQuestionSchema.safeParse({
    question,
    options,
    correct: d.correct,
    explanation,
  });
  return parsed.success
    ? { ok: true, value: parsed.data }
    : { ok: false, errors: { question: "A pergunta está fora do formato do quiz." } };
}
