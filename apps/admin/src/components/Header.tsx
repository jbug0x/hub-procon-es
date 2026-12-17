import type { ReactNode } from "react";

/**
 * Cabeçalho no padrão do site do Procon-ES (como o do hub do tablet): marca à esquerda,
 * formas diagonais azuis com o nome do governo, faixa azul embaixo (`children` à direita).
 */
export function Header({ children }: { children?: ReactNode }) {
  return (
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
        <div className="band-right">{children}</div>
      </div>
    </header>
  );
}
