import { manifest as quiz } from "@hub/game-quiz/manifest";
import { quizQuestionSchema } from "@hub/game-quiz/schema";
import type { z } from "zod";

export interface ServerGameType {
  id: string;
  name: string;
  schemaVersion: number;
  /** Formato de cada item de conteúdo (`game_content.data`), validado antes de gravar. */
  content: z.ZodType;
}

/**
 * Tipos de jogo que a API sabe validar (ADR 0006). Tipo novo = pacote novo em
 * packages/games e uma linha aqui, no tablet e no painel.
 */
const TYPES: ServerGameType[] = [
  { id: quiz.id, name: quiz.name, schemaVersion: quiz.schemaVersion, content: quizQuestionSchema },
];

export const serverGameTypes: readonly ServerGameType[] = TYPES;

export function serverGameType(id: string): ServerGameType | null {
  return TYPES.find((t) => t.id === id) ?? null;
}
