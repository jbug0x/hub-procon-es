# 0011 — Retenção dos dados de jogo e o que o observador vê

**Status:** Aceita · **Data:** 2026-12-18

## Contexto

A revisão LGPD da fase 4 (painel web) não achou nada bloqueante, mas levantou dois pontos que dependiam de decisão:

1. **Retenção.** Partidas (`play_events`) e pontuações (`scores`) ficam guardadas com data e hora exatas e o tablet onde aconteceram, sem prazo de expiração. Não há dado pessoal (ADR 0004: só apelido livre de até 5 letras), mas a LGPD pede que o prazo de guarda seja uma decisão explícita.
2. **Hora exata para o observador.** O ranking do painel mostrava a todos os perfis apelido + tablet + hora exata. "Tablet da recepção às 14:32" pode ser cruzado com o registro de atendimento do Procon e levar a uma pessoa. O observador (presidência) não precisa da hora.

O usuário decidiu os dois pontos em 2026-12-18.

## Decisão

- **Retenção por tempo indeterminado.** Partidas, pontuações e auditoria são guardadas sem prazo: não têm dado pessoal, o ranking é eterno (nada é apagado, regra do projeto) e as estatísticas comparam períodos. Rever se a Prodest definir política de backup/retenção para o servidor, ou se algum dado pessoal passar a ser guardado.
- **O observador vê o dia, não a hora.** Em `GET /admin/games/:id/scores`, a API devolve `playedOn` (dia, fuso de Brasília) para todos e `playedAt` (data e hora) só para admin e editor, que precisam dele para moderar. Para o observador também vem nulo `hiddenBy` (login de quem ocultou), que é assunto da moderação; a auditoria completa já é só do admin.
- A regra fica **na API**, não só na tela.

## Consequências

- Nenhuma rotina de limpeza ou agregação de dados antigos por enquanto.
- As estatísticas continuam só com contagens por dia; nenhuma tela mostra a hora de uma partida ao observador.
- Outras medidas da mesma revisão, sem decisão nova: a API tira os metadados (EXIF/XMP, que podem ter GPS) das imagens enviadas e não guarda mais o nome original do arquivo; as respostas de `/admin/*` e `/auth/*` vão com `Cache-Control: no-store`.
