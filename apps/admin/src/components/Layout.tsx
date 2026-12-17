import { Link, NavLink, Outlet } from "react-router";

import { menuFor, ROLE_LABELS } from "../menu";
import { useSession, useUser } from "../session";
import { Header } from "./Header";

/** Moldura das páginas com sessão: cabeçalho, usuário logado e menu do perfil. */
export function Layout() {
  const user = useUser();
  const { logout } = useSession();
  return (
    <div className="shell">
      <Header>
        <span className="who">
          <strong>{user.username}</strong> · {ROLE_LABELS[user.role]}
        </span>
        <Link to="/senha" className="band-link">
          Trocar senha
        </Link>
        <button type="button" className="band-button" onClick={() => void logout()}>
          Sair
        </button>
      </Header>
      <div className="body">
        <nav className="menu" aria-label="Menu do painel">
          {menuFor(user.role).map((m) => (
            <NavLink key={m.to} to={m.to} end={m.to === "/"} className="menu-item">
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
