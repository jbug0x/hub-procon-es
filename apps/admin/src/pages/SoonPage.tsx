/** Página do menu que chega numa etapa seguinte da fase 4. */
export function SoonPage({ title, step }: { title: string; step: number }) {
  return (
    <section className="page">
      <h1 className="page-title">{title}</h1>
      <p className="muted">Esta tela chega na etapa {step} da fase 4.</p>
    </section>
  );
}
