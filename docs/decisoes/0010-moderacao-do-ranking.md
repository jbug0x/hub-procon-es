# 0010 — Moderação do ranking chega ao tablet pela sincronização

**Status:** Aceita · **Data:** 2026-12-17

## Contexto

No painel, admin e editor podem ocultar uma pontuação (apelido ofensivo que escapou do filtro, por exemplo). A API já tirava a pontuação ocultada do ranking "Geral" (`hidden_at`). Mas o tablet que gravou a pontuação guarda uma cópia para o ranking "Este tablet", que funciona sem rede: sem aviso, o apelido continuaria no pódio local daquele tablet.

O usuário escolheu, em 2026-12-17, que a **sincronização avise** o tablet (em vez de deixar o ranking local sem moderação ou de tirar o ranking local).

## Decisão

- **Ocultar e reexibir usam o mesmo contador de versão do conteúdo** (ADR 0008). Ao ocultar ou reexibir, a pontuação ganha `moderation_version` = próxima versão do conteúdo, na mesma transação da auditoria.
- **`GET /sync/content` traz `moderation`:** a lista `{ scoreId, hidden }` das pontuações **daquele tablet** com `moderation_version` maior que a versão pedida. Cada tablet recebe só as próprias pontuações; nenhum apelido de outro tablet viaja.
- Com `reset: true`, vem o estado de todas as pontuações moderadas daquele tablet.
- **No tablet**, a pontuação ganha `hidden_at` local. Ela é marcada ou desmarcada na mesma transação que grava o conteúdo e a versão, e sai do ranking "Este tablet" e do cálculo de posição no fim de jogo. Nada é apagado: reexibir no painel devolve a pontuação ao pódio local.
- **Compatibilidade:** `moderation` é opcional. APK antigo ignora o campo; API antiga não manda e o tablet novo entende como lista vazia.
- **Permissões:** ver as pontuações, todos os perfis. Ocultar e reexibir, admin e editor. Ocultar pede confirmação no painel.

## Consequências

- Uma coluna nova na API (`scores.moderation_version`, com índice por tablet) e uma no SQLite do tablet (`scores.hidden_at`).
- A moderação chega ao tablet na próxima sincronização com a rede do Procon. Até lá, o apelido continua no pódio local daquele tablet.
- Ocultar uma pontuação sobe a versão do conteúdo: todos os tablets fazem uma sincronização de conteúdo, mas só o tablet dono recebe a pontuação na lista.
- A migração do tablet que cria `hidden_at` zera a versão local do conteúdo. Assim, um tablet que sincronizou com o APK antigo (que descartava `moderation`) recebe todas as moderações dele depois da atualização.
- **Limitação:** a moderação segue o `deviceId` da API. Se um tablet for registrado de novo **sem** apagar o banco local, as pontuações antigas dele ficam presas ao registro anterior e a moderação delas não chega mais. Hoje um registro novo vem de reinstalação, que limpa o banco local; se surgir outro fluxo, zerar a versão e as pontuações locais já sincronizadas ao registrar.
- Pontuações ocultadas antes desta mudança (só por SQL manual: não havia rota para isso) ficam com `moderation_version` nulo e não chegam ao tablet.
