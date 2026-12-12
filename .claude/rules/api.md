---
paths:
  - "apps/api/**"
---

# Regras da API

- Toda entrada é validada com Zod (schemas de `packages/shared` ou do módulo de jogo) antes de tocar no banco.
- Rotas de tablet exigem token de aparelho válido e ativo; rotas do painel exigem sessão. Nunca misturar os dois.
- **Permissões checadas no servidor**, por perfil (`admin`, `editor`, `viewer`), conforme a tabela em `docs/arquitetura.md`. O painel esconder um botão não é proteção.
- Rotas de sincronização são idempotentes: inserção por UUID do tablet com `ON CONFLICT DO NOTHING`; responder com a lista de IDs aceitos.
- Toda escrita feita pelo painel grava em `audit_log` (usuário, ação, entidade, antes, depois) **na mesma transação**.
- Nada é apagado com `DELETE` em jogos, conteúdo ou pontuações: usar estado `archived`, `archived_at` ou `hidden_at`.
- Apelidos recebidos passam de novo pelo filtro de `packages/shared`; rejeitados são descartados (não quebram o lote).
- Limite de requisições nas rotas de tablet.
- Senhas com hash forte (argon2 ou bcrypt). Tokens de aparelho guardados só como hash.
- Logs não registram tokens, senhas nem corpo de requisição de login.
- Nenhuma chamada a serviço externo.
