# 0002 — Postgres próprio na Prodest em vez de Supabase

**Status:** Aceita · **Data:** 2026-12-11

## Contexto

O Supabase em nuvem daria autenticação, storage e API prontos, mas guardaria os dados de um órgão público em servidor de terceiro. O Supabase self-hosted exige cerca de dez containers para manter.

## Decisão

PostgreSQL próprio, hospedado nos servidores da Prodest, acessado apenas por uma API Fastify nossa.

- Autenticação do painel implementada na API (sessão + hash de senha).
- Imagens guardadas em disco no servidor, endereçadas por hash SHA-256.

## Consequências

- Dados permanecem na infraestrutura do Estado.
- Sem custo recorrente nem limites de plano.
- Autenticação, upload de imagens e backup são responsabilidade nossa. O backup do Postgres precisa ser combinado com a Prodest.
