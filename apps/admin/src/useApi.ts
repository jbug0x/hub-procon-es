import { useCallback, useEffect, useState } from "react";
import type { z } from "zod";

import { api } from "./api";

/** Carrega uma rota GET e permite recarregar depois de uma alteração. */
export function useApi<S extends z.ZodType>(path: string, schema: S) {
  const [data, setData] = useState<z.infer<S> | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    const r = await api(path, schema);
    if (r.ok) {
      setData(r.data);
      setError(null);
    } else setError(r.message);
  }, [path, schema]);

  useEffect(() => {
    setData(null);
    void reload();
  }, [reload]);

  return { data, error, reload };
}
