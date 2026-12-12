---
paths:
  - "apps/api/src/db/**"
  - "**/drizzle/**"
  - "**/*.sql"
---

# Regras do banco de dados

- Schema definido no Drizzle; toda mudança gera uma **nova** migration. Nunca editar migration já aplicada em algum ambiente.
- Nenhuma coluna para dado pessoal de jogador (ver ADR 0004). Se uma tarefa parecer exigir isso, pare e pergunte ao usuário.
- Soft delete: `status = 'archived'`, `archived_at` ou `hidden_at`. Sem `ON DELETE CASCADE` em tabelas de pontuação e estatística.
- IDs vindos do tablet (pontuações, eventos) são UUID com chave primária, para a inserção idempotente.
- Conteúdo de jogo em `jsonb`, sempre validado pelo schema Zod do tipo antes de gravar.
- Datas em `timestamptz`, gravadas em UTC.
- Índices para as consultas de ranking (`game_id, points DESC` filtrando `hidden_at IS NULL`).
