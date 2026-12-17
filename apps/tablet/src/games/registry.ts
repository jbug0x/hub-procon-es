import { manifest as quiz } from "@hub/game-quiz/manifest";
import { QuizGame } from "@hub/game-quiz/tablet";
import type { ComponentType } from "react";

/** O que todo módulo de jogo recebe do hub (.claude/rules/jogos.md). */
export interface GamePlayProps {
  title: string;
  content: readonly unknown[];
  config: unknown;
  onFinish: (result: { points: number }) => void;
  onExit: () => void;
}

export interface GameType {
  name: string;
  schemaVersion: number;
  Play: ComponentType<GamePlayProps>;
}

/**
 * Tipos de jogo que este APK sabe jogar. Tipo novo = pacote novo em packages/games e uma
 * linha aqui (ADR 0006). Jogo de tipo desconhecido aparece como "atualização necessária".
 */
const GAME_TYPES: Record<string, GameType> = {
  [quiz.id]: { name: quiz.name, schemaVersion: quiz.schemaVersion, Play: QuizGame },
};

export function gameTypeOf(typeId: string): GameType | null {
  return GAME_TYPES[typeId] ?? null;
}
