# 0008 — Sessão do painel, imagens em disco e detalhes da sincronização

**Status:** Aceita · **Data:** 2026-12-14

## Contexto

Antes de começar a API (Fase 1) faltava definir como o painel autentica, onde ficam as imagens dos jogos e alguns detalhes da sincronização que a arquitetura deixava em aberto.

## Decisão

- **Sessão do painel no Postgres**, com cookie `httpOnly` (tabela `sessions`), em vez de JWT. Desativar um usuário derruba a sessão na hora.
- **Senhas com argon2** (`@node-rs/argon2`: código nativo pré-compilado, sem chamada de rede).
- **Imagens em disco**, num volume do servidor, com o nome igual ao SHA-256 do arquivo. O banco guarda só os metadados (`assets`). A pasta entra no backup combinado com a Prodest.
- **Registro de tablets por código de uso único** (tabela `device_registration_codes`: hash do código, validade, uso, quem gerou).
- **Versão do conteúdo:** um contador global que sobe a cada alteração de jogo ou conteúdo. O tablet pede "o que mudou depois da versão X".
- **Lotes validados item a item:** a API responde `accepted` (gravados, inclusive reenvios) e `rejected` (com motivo; nunca serão aceitos). O tablet tira os dois da fila. Assim um item ruim não trava a fila para sempre.
- **Lista de bloqueio em duas partes:** termos bloqueados em qualquer posição do apelido e termos curtos bloqueados só quando são o apelido inteiro (para não barrar "CURSO" ou "PAULO").
- **Testes da API contra Postgres de verdade**, num banco `hub_test` no mesmo container de desenvolvimento.

## Consequências

- Duas tabelas a mais do que o rascunho da arquitetura (`sessions`, `device_registration_codes`).
- O backup do servidor precisa incluir a pasta de imagens, além do dump do Postgres.
- Rodar os testes da API exige o Docker aberto (`pnpm db:up`).
