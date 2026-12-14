import type { z } from "zod";

import { idSchema } from "./schemas/common";

export interface BatchSplit<T> {
  valid: T[];
  /** IDs de itens com formato errado. Itens sem ID legível são ignorados. */
  invalidIds: string[];
}

/**
 * Valida um lote item a item: um item ruim não derruba o lote inteiro
 * (senão a fila do tablet travaria para sempre no mesmo item).
 */
export function splitBatch<S extends z.ZodType>(
  items: readonly unknown[],
  schema: S,
): BatchSplit<z.infer<S>> {
  const result: BatchSplit<z.infer<S>> = { valid: [], invalidIds: [] };
  for (const item of items) {
    const parsed = schema.safeParse(item);
    if (parsed.success) {
      result.valid.push(parsed.data);
      continue;
    }
    const id =
      typeof item === "object" && item !== null
        ? idSchema.safeParse((item as { id?: unknown }).id)
        : null;
    if (id?.success) result.invalidIds.push(id.data);
  }
  return result;
}
