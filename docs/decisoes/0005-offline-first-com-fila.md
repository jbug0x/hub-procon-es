# 0005 — App offline-first com fila de sincronização

**Status:** Aceita · **Data:** 2026-12-11

## Contexto

Os tablets vão a eventos externos onde não há acesso à rede do Procon (ver [0003](0003-sem-tunel-inicialmente.md)). O jogo não pode travar na frente do público por falta de rede.

## Decisão

- O tablet guarda localmente (SQLite) todo o conteúdo dos jogos, as imagens e um ranking local.
- Pontuações e eventos de uso entram numa fila local, cada um com UUID gerado no tablet.
- Quando a API interna responde, o tablet envia a fila em lotes. A API insere de forma idempotente e devolve os IDs aceitos; só esses saem da fila.
- O ranking tem duas abas: **Este tablet** (sempre disponível) e **Geral** (só com a API acessível; caso contrário, mostra mensagem explicando que precisa da rede do Procon-ES).

## Consequências

- Mudanças feitas no painel (conteúdo, estado de jogo) só chegam a um tablet na sua próxima sincronização.
- O tablet precisa lidar com conteúdo cujo tipo de jogo ele não conhece (APK desatualizado).
