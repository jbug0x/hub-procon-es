import { healthResponseSchema } from "@hub/shared";
import { useEffect, useState } from "react";

import { api } from "../api";
import { ROLE_LABELS } from "../menu";
import { useUser } from "../session";

type Status = "checking" | "ok" | "offline";

export function HomePage() {
  const user = useUser();
  const [status, setStatus] = useState<Status>("checking");

  useEffect(() => {
    let alive = true;
    void api("/health", healthResponseSchema).then(
      (r) => alive && setStatus(r.ok ? "ok" : "offline"),
    );
    return () => {
      alive = false;
    };
  }, []);

  return (
    <section className="page">
      <h1 className="page-title">Olá, {user.username}</h1>
      <p className="muted">Seu perfil: {ROLE_LABELS[user.role]}.</p>
      <p className="muted">
        Aqui a equipe do Procon-ES vai cuidar dos jogos, das perguntas, do ranking e dos tablets. As
        telas chegam nas próximas etapas.
      </p>
      <div className="card status">
        <span className={`dot dot-${status}`} aria-hidden="true" />
        {status === "checking" && "Conferindo a API…"}
        {status === "ok" && "API conectada."}
        {status === "offline" && "A API não respondeu. Confira se ela está ligada."}
      </div>
    </section>
  );
}
