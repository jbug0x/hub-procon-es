import { NavLink, Outlet } from "react-router";

/** Itens do menu. As próximas etapas da fase 4 preenchem (e filtram por perfil). */
const MENU: { to: string; label: string }[] = [{ to: "/", label: "Início" }];

/**
 * Moldura do painel, no padrão do site do Procon-ES (como o cabeçalho do hub do tablet):
 * marca à esquerda, formas diagonais azuis com o nome do governo, faixa azul embaixo.
 */
export function Layout() {
  return (
    <div className="shell">
      <header className="header">
        <div className="header-top">
          <div className="brand">
            <span className="brand-name">PROCON-ES</span>
            <span className="brand-sub">Instituto Estadual de Proteção e Defesa do Consumidor</span>
          </div>
          <div className="shapes" aria-hidden="true">
            <span className="shape shape-a" />
            <span className="shape shape-b" />
            <span className="shape shape-c" />
          </div>
          <div className="gov">
            <span className="gov-name">GOVERNO DO ESTADO</span>
            <span className="gov-name">DO ESPÍRITO SANTO</span>
            <span className="gov-sub">Secretaria da Justiça</span>
          </div>
        </div>
        <div className="band">
          <span className="band-title">PAINEL DOS JOGOS</span>
        </div>
      </header>
      <div className="body">
        <nav className="menu" aria-label="Menu do painel">
          {MENU.map((m) => (
            <NavLink key={m.to} to={m.to} end className="menu-item">
              {m.label}
            </NavLink>
          ))}
        </nav>
        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
