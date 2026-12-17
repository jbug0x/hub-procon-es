/**
 * Regras da partida no modo fliperama (docs/arquitetura.md):
 * - joga até errar; cada acerto vale 1 ponto (sem bônus por tempo);
 * - perguntas sorteadas sem repetir até acabar o banco; depois reembaralha, sem repetir
 *   logo em seguida a última pergunta feita.
 */
export type Random = () => number;

export function shuffle<T>(items: readonly T[], random: Random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j] as T, out[i] as T];
  }
  return out;
}

export function createQuizRun<Q>(questions: readonly Q[], random: Random = Math.random) {
  if (questions.length === 0) throw new Error("quiz sem perguntas");
  let bag: number[] = [];
  let last = -1;
  let points = 0;
  let over = false;

  const draw = (): number => {
    if (bag.length === 0) {
      bag = shuffle(
        questions.map((_, i) => i),
        random,
      );
      // Não repetir de cara a pergunta que acabou de sair.
      if (bag.length > 1 && bag[0] === last) bag.push(bag.shift() as number);
    }
    last = bag.shift() as number;
    return last;
  };

  let current = draw();

  return {
    get question(): Q {
      return questions[current] as Q;
    },
    get points() {
      return points;
    },
    get over() {
      return over;
    },
    /** Registra a resposta. Errou: fim de partida. */
    answer(correct: boolean): void {
      if (over) return;
      if (correct) points += 1;
      else over = true;
    },
    /** Vai para a próxima pergunta (só depois de um acerto). */
    next(): void {
      if (!over) current = draw();
    },
  };
}
