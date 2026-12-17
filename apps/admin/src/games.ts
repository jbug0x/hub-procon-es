import { type ContentEditorProps, QuizEditor } from "@hub/game-quiz/admin";
import type { ComponentType } from "react";

/**
 * Editor de conteúdo de cada tipo de jogo (vem do próprio módulo, ADR 0006). Tipo novo =
 * uma linha aqui, como no registro do tablet e da API.
 */
const EDITORS: Record<string, ComponentType<ContentEditorProps>> = {
  quiz: QuizEditor,
};

export function contentEditorFor(typeId: string) {
  return EDITORS[typeId] ?? null;
}
