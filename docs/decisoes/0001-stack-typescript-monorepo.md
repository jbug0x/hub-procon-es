# 0001 — Stack TypeScript em monorepo

**Status:** Aceita · **Data:** 2026-12-11

## Contexto

O projeto tem três aplicações (app do tablet, painel web, API) que compartilham tipos, regras de validação e o formato dos jogos. Será mantido por uma equipe pequena de TI, em várias máquinas.

## Decisão

- TypeScript em modo strict em todas as partes.
- Monorepo com pnpm workspaces + Turborepo.
- Tablet: Expo / React Native. Painel: React + Vite. API: Node + Fastify.
- Banco: PostgreSQL com Drizzle (schema e migrations versionados).
- Validação com Zod em `packages/shared`, usada nas três pontas.

## Consequências

- Uma linguagem só; mudar um tipo compartilhado acusa erro de compilação em todos os lugares afetados.
- O APK é gerado localmente (sem EAS Build), o que exige JDK e Android SDK nas máquinas de desenvolvimento.
