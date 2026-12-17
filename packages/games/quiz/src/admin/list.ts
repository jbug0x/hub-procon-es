import { quizQuestionSchema } from "../schema";

/** Perguntas por página no painel. */
export const PAGE_SIZE = 25;

export interface ListedItem<T> {
  item: T;
  /** Posição na lista completa (1, 2, 3…): não muda com a busca. */
  number: number;
}

/** Minúsculas e sem acento: "Garantia" acha "garantía", "GARANTIA"… */
export function normalizeText(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

/** Texto em que a busca procura: enunciado, alternativas e explicação. */
function searchable(data: unknown): string {
  const q = quizQuestionSchema.safeParse(data);
  if (!q.success) return "";
  return normalizeText([q.data.question, ...q.data.options, q.data.explanation].join(" "));
}

/** Filtra pela busca (todas as palavras precisam aparecer), mantendo a numeração. */
export function filterItems<T extends { data: unknown }>(
  items: readonly T[],
  query: string,
): ListedItem<T>[] {
  const all = items.map((item, i) => ({ item, number: i + 1 }));
  const words = normalizeText(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return all;
  return all.filter(({ item }) => {
    const text = searchable(item.data);
    return words.every((w) => text.includes(w));
  });
}

/** Uma página da lista; página fora do intervalo vai para a mais próxima. */
export function pageOf<T>(list: readonly T[], page: number, size = PAGE_SIZE) {
  const pages = Math.max(1, Math.ceil(list.length / size));
  const current = Math.min(Math.max(1, Math.floor(page)), pages);
  return { rows: list.slice((current - 1) * size, current * size), page: current, pages };
}
