import { colors, palette, radius, spacing, textStyles, touch } from "@hub/ui";
import { useMemo, useReducer, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { createQuizRun } from "../logic";
import { parseQuestions, type QuizQuestion } from "../schema";

export interface QuizGameProps {
  title: string;
  /** Itens de `game_content.data` do jogo, como estão no banco local. */
  content: readonly unknown[];
  config: unknown;
  /** Fim da partida (primeiro erro). O hub grava e mostra o fim de jogo. */
  onFinish: (result: { points: number }) => void;
  /** Sair no meio da partida. */
  onExit: () => void;
}

const LETTERS = ["A", "B", "C", "D"];

/**
 * Quiz em modo fliperama: joga até errar, 1 ponto por acerto, sem tempo. Depois de cada
 * resposta mostra a certa e uma explicação; a pessoa segue quando terminar de ler.
 * Não acessa rede nem banco (.claude/rules/jogos.md).
 */
export function QuizGame({ title, content, onFinish, onExit }: QuizGameProps) {
  const questions = useMemo(() => parseQuestions(content), [content]);
  if (questions.length === 0) {
    return (
      <View style={styles.screen}>
        <Band title={title} points={null} onExit={onExit} />
        <View style={styles.empty}>
          <Text style={[textStyles.screenTitle, styles.emptyTitle]}>
            Sem perguntas por enquanto
          </Text>
          <Text style={[textStyles.body, styles.muted]}>
            Este jogo ainda não tem perguntas neste tablet. Elas chegam quando ele sincronizar na
            rede do Procon-ES.
          </Text>
          <Pressable accessibilityRole="button" onPress={onExit} style={styles.primary}>
            <Text style={[textStyles.button, styles.primaryText]}>Voltar aos jogos</Text>
          </Pressable>
        </View>
      </View>
    );
  }
  return <Round title={title} questions={questions} onFinish={onFinish} onExit={onExit} />;
}

function Round({
  title,
  questions,
  onFinish,
  onExit,
}: {
  title: string;
  questions: QuizQuestion[];
  onFinish: QuizGameProps["onFinish"];
  onExit: () => void;
}) {
  const [run] = useState(() => createQuizRun(questions));
  const [chosen, setChosen] = useState<number | null>(null);
  const [, rerender] = useReducer((n: number) => n + 1, 0);
  const q = run.question;
  const answered = chosen !== null;
  const right = answered && chosen === q.correct;

  const choose = (i: number) => {
    if (answered) return;
    setChosen(i);
    run.answer(i === q.correct);
  };
  const advance = () => {
    if (run.over) return onFinish({ points: run.points });
    run.next();
    setChosen(null);
    rerender();
  };

  return (
    <View style={styles.screen}>
      <Band title={title} points={run.points} onExit={onExit} />
      <ScrollView contentContainerStyle={styles.body}>
        <Text style={[textStyles.screenTitle, styles.question]}>{q.question}</Text>
        <View style={styles.options}>
          {q.options.map((text, i) => {
            const isRight = answered && i === q.correct;
            const isWrongPick = answered && i === chosen && !right;
            return (
              <Pressable
                key={`${i}-${text}`}
                accessibilityRole="button"
                accessibilityLabel={`Alternativa ${LETTERS[i]}: ${text}`}
                accessibilityState={{ disabled: answered, selected: i === chosen }}
                onPress={() => choose(i)}
                style={({ pressed }) => [
                  styles.option,
                  pressed && !answered && styles.optionPressed,
                  isRight && styles.optionRight,
                  isWrongPick && styles.optionWrong,
                  answered && !isRight && !isWrongPick && styles.optionFaded,
                ]}
              >
                <View
                  style={[
                    styles.letter,
                    isRight && styles.letterRight,
                    isWrongPick && styles.letterWrong,
                  ]}
                >
                  <Text
                    style={[
                      textStyles.button,
                      isRight || isWrongPick ? styles.letterTextOn : styles.letterText,
                    ]}
                  >
                    {isRight ? "✓" : isWrongPick ? "✗" : LETTERS[i]}
                  </Text>
                </View>
                <Text style={[textStyles.bodyStrong, styles.optionText]}>{text}</Text>
              </Pressable>
            );
          })}
        </View>
        {answered && (
          <View style={[styles.feedback, right ? styles.feedbackRight : styles.feedbackWrong]}>
            <View style={styles.feedbackText}>
              <Text
                style={[textStyles.sectionTitle, right ? styles.rightTitle : styles.wrongTitle]}
              >
                {right ? "Acertou!" : "Não foi dessa vez"}
              </Text>
              <Text style={[textStyles.body, styles.explanation]}>{q.explanation}</Text>
            </View>
            <Pressable accessibilityRole="button" onPress={advance} style={styles.primary}>
              <Text style={[textStyles.button, styles.primaryText]}>
                {run.over ? "Ver resultado →" : "Próxima pergunta →"}
              </Text>
            </Pressable>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

function Band({
  title,
  points,
  onExit,
}: {
  title: string;
  points: number | null;
  onExit: () => void;
}) {
  return (
    <View style={styles.band}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Sair do jogo"
        onPress={onExit}
        style={styles.exit}
      >
        <Text style={[textStyles.sectionTitle, styles.bandText]}>← {title}</Text>
      </Pressable>
      {points !== null && (
        <View style={styles.score} accessibilityLabel={`${points} acertos`}>
          <Text style={[textStyles.label, styles.scoreLabel]}>ACERTOS</Text>
          <Text style={[textStyles.nicknameLarge, styles.scoreValue]}>
            {String(points).padStart(2, "0")}
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  band: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.xxl,
    paddingVertical: spacing.sm,
    backgroundColor: colors.primaryPressed,
  },
  exit: { minHeight: touch.minTarget, justifyContent: "center", flexShrink: 1 },
  bandText: { color: colors.onPrimary },
  score: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  scoreLabel: { color: palette.blue[100], letterSpacing: 1 },
  scoreValue: { color: colors.accent },
  body: { padding: spacing.xxl, gap: spacing.xl },
  question: { color: colors.textTitle, fontSize: 32, lineHeight: 40 },
  options: { flexDirection: "row", flexWrap: "wrap", gap: spacing.lg },
  option: {
    flexBasis: "48%",
    flexGrow: 1,
    minHeight: 104,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.lg,
    padding: spacing.lg,
    borderRadius: radius.card,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  optionPressed: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  optionRight: { backgroundColor: colors.successSoft, borderColor: colors.success },
  optionWrong: { backgroundColor: colors.errorSoft, borderColor: colors.error },
  optionFaded: { opacity: 0.45 },
  letter: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primarySoft,
  },
  letterRight: { backgroundColor: colors.success },
  letterWrong: { backgroundColor: colors.error },
  letterText: { color: colors.primary, fontSize: 22 },
  letterTextOn: { color: colors.onPrimary, fontSize: 22 },
  optionText: { flex: 1, color: colors.text, fontSize: 21, lineHeight: 28 },
  feedback: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xl,
    padding: spacing.xl,
    borderRadius: radius.card,
    borderWidth: 2,
  },
  feedbackRight: { backgroundColor: colors.successSoft, borderColor: colors.success },
  feedbackWrong: { backgroundColor: colors.errorSoft, borderColor: colors.error },
  feedbackText: { flex: 1, gap: spacing.xs },
  rightTitle: { color: colors.success },
  wrongTitle: { color: colors.error },
  explanation: { color: colors.text },
  primary: {
    minHeight: touch.buttonHeight,
    justifyContent: "center",
    paddingHorizontal: spacing.xxl,
    borderRadius: radius.button,
    backgroundColor: colors.primary,
  },
  primaryText: { color: colors.onPrimary },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", gap: spacing.lg, padding: 48 },
  emptyTitle: { color: colors.primary },
  muted: { color: colors.textMuted, textAlign: "center", maxWidth: 640 },
});
