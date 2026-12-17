import { Link } from "react-router";

export function NotFoundPage() {
  return (
    <section className="page">
      <h1 className="page-title">Página não encontrada</h1>
      <p className="muted">
        Esse endereço não existe no painel. <Link to="/">Voltar ao início</Link>.
      </p>
    </section>
  );
}
