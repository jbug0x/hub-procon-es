---
paths:
  - "apps/admin/**"
---

# Regras do painel web

- Três perfis: `admin`, `editor`, `viewer` (observador). A interface esconde o que o perfil não pode fazer, mas a proteção real está na API.
- O editor de conteúdo de cada jogo é importado do módulo do jogo (`@hub/game-<tipo>/admin`). O painel não conhece os detalhes de cada tipo.
- Ações destrutivas (arquivar jogo, ocultar entrada do ranking, desativar tablet) pedem confirmação.
- Sem fontes, scripts ou estilos de CDN. Tudo empacotado no build.
- Textos de interface em português, claros para usuários não técnicos (a presidência usa o perfil observador).
- Upload de imagem: validar tipo e tamanho antes de enviar; a API valida de novo.
