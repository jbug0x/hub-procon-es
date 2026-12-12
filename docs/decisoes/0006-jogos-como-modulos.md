# 0006 — Jogos como módulos num único APK

**Status:** Aceita · **Data:** 2026-12-11

## Contexto

A ideia inicial era um aplicativo por jogo. Isso multiplicaria instalações e atualizações em cada tablet. Além disso, vários jogos planejados (quiz infantil, quiz de golpes digitais, quiz para idosos) usam a mesma mecânica com conteúdos diferentes, e outros terão mecânicas próprias (memória, arrastar e soltar).

## Decisão

- Um único APK (o hub).
- Cada **tipo de jogo** é um pacote em `packages/games/<tipo>`, com schema do conteúdo, tela de jogar (React Native), editor do painel (React web) e manifesto.
- Cada **jogo** é uma instância de um tipo, criada no painel com conteúdo próprio, sem código novo.

## Consequências

- Novo quiz = cadastro no painel. Nova mecânica = novo pacote + nova versão do APK.
- O formato do conteúdo de cada tipo é versionado (`schema_version`) para que tablets com APK antigo não quebrem com conteúdo novo.
