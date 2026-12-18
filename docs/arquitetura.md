# Arquitetura

## Visão geral

```
┌──────────────── Rede do Procon-ES / Prodest ────────────────┐
│                                                              │
│   ┌──────────┐   HTTP (rede interna)   ┌───────┐   ┌──────┐  │
│   │ Tablets  │ ──────────────────────▶ │  API  │──▶│  PG  │  │
│   │ (APK)    │ ◀────────────────────── │Fastify│   └──────┘  │
│   └──────────┘                         └───────┘             │
│                                            ▲                 │
│   ┌──────────┐   HTTP (rede interna)       │                 │
│   │ Painel   │ ────────────────────────────┘                 │
│   │ (web)    │                                               │
│   └──────────┘                                               │
└──────────────────────────────────────────────────────────────┘

Fora da rede (eventos externos): o tablet roda offline com o conteúdo
da última sincronização e guarda as pontuações numa fila local.
```

- **Sem túnel por enquanto.** Tudo acessível só pela rede interna. O Cloudflare Tunnel fica para depois, se a Prodest liberar (ver [ADR 0003](decisoes/0003-sem-tunel-inicialmente.md)). O endereço da API é configurável no app para que essa mudança seja só de configuração.
- **Postgres e API** rodam em containers (docker-compose) num servidor da Prodest.
- **Painel** é um build estático servido pela própria API (ou por um nginx no mesmo servidor).

## Componentes

### App do tablet (`apps/tablet`)

- **Hub:** tela inicial com a grade de jogos ativos e bloqueados.
- **Jogos:** cada jogo usa um módulo de `packages/games/*`, com o conteúdo vindo do banco.
- **Hub (`apps/tablet/src/screens/HubScreen.tsx`):** cabeçalho no padrão do site, faixa com o selo de sincronização, grade de 4 colunas lida só do banco local. Cada cartão tem capa (só depois de baixada; antes, a inicial do título), etiqueta de público (`todos`, `criancas`, `idosos`, `adultos`, campo `audience` do jogo), título e descrição. Jogo bloqueado aparece tracejado, com cadeado, e não abre.
- **Ranking (`apps/tablet/src/screens/RankingScreen.tsx`):** botão "Ranking" na faixa do hub (só aparece se há jogo ativo); escolha do jogo por botões no topo. Aba "Este tablet" lida do SQLite (funciona sem rede; pontuação ainda na fila aparece com "aguardando envio"). Aba "Geral" consultada ao vivo em `GET /ranking/:gameId` só quando aberta, sem guardar nada; sem rede mostra "Ranking geral indisponível aqui" com botão para a aba local. Pódio dos 3 primeiros e lista até o 50º.
- **Campo novo em conteúdo:** a migration do tablet que cria a coluna também zera `contentVersion` no `meta`, para o tablet baixar tudo de novo; senão os jogos já baixados ficariam sem o valor novo.
- **Armazenamento local (SQLite, `apps/tablet/src/db`):** expo-sqlite + Drizzle. Tabelas `meta` (versão do conteúdo, endereço da API), `games`, `game_content`, `assets` (manifesto; `downloaded_at` nulo = falta baixar), `scores` (fila e ranking "Este tablet": sem `synced_at` = na fila; continuam guardadas depois de sincronizar; recusadas ficam fora do ranking), `play_events` (apagados quando a API confirma) e `sync_log` (últimas 500 linhas).
  - **Gravações só por `store.write`:** BEGIN/COMMIT feitos à mão e uma gravação por vez. O `db.transaction` do driver do Expo é síncrono e deixaria escapar gravações com `await`.
  - `applyContent` aplica a resposta de `/sync/content` numa transação só, com a versão do conteúdo junto; `reset` substitui tudo.
  - Migrations do drizzle-kit embutidas em `migrations.generated.ts` (`pnpm --filter @hub/tablet db:generate`), aplicadas na abertura do app com `PRAGMA user_version`. Nunca editar migration já instalada num tablet.
  - Testes em Node (Vitest) com o SQLite do próprio Node no lugar do expo-sqlite.
- **Sincronização:** de tempos em tempos (e ao voltar ao hub), tenta `GET /health` no endereço interno. Se responder, envia a fila e baixa o conteúdo novo. Se não responder, segue offline em silêncio.
- **Modo quiosque (`apps/tablet/src/kiosk`, módulo nativo `apps/tablet/modules/kiosk`):** depois do registro o app pede ao Android para se fixar na tela (`startLockTask`, fixação de tela, ADR 0009; o Android pede confirmação) e repete ao voltar ao primeiro plano. Módulo nativo local só em Kotlin, sem permissão nenhuma. Sem toque por 2 minutos, volta ao hub de qualquer tela. Saída da equipe: 5 toques na marca "PROCON-ES" do cabeçalho em até 3 s abrem o teclado do PIN (teclado próprio, sem o do Android); PIN certo libera a fixação e liga o **modo manutenção** (faixa dourada no topo), que volta a fixar pelo botão ou após 2 minutos sem toque. 5 PINs errados seguidos bloqueiam novas tentativas por 1 minuto. Cada tablet precisa de senha de bloqueio de tela para a fixação valer (ver `docs/ambiente.md`).

### API (`apps/api`)

- Única porta de entrada para o banco.
- Dois públicos com autenticação distinta:
  - **Tablets:** token por aparelho (ver Registro de tablets).
  - **Painel:** sessão de usuário com perfil (admin, editor, observador).
- Valida tudo com os schemas Zod de `packages/shared` e do módulo de jogo correspondente.
- Limite de requisições nas rotas dos tablets.
- Grava auditoria em toda alteração feita pelo painel.

### Painel web (`apps/admin`)

- Estatísticas de uso, gerenciamento de jogos e conteúdo, moderação do ranking, usuários, auditoria.
- O editor de conteúdo de cada jogo vem do próprio módulo do jogo.
- React + Vite + React Router. Cores e fontes de `@hub/ui`: `cssVariables()` e as fontes empacotadas são injetadas na abertura (`src/theme.ts`); o CSS usa só `var(--cor-*)` e `var(--azul-*)`.
- Servido pela própria API em `/painel` (`apps/api/src/plugins/panel.ts`, decisão de 2026-12-17), a partir de `ADMIN_DIR` (padrão `../admin/dist`). Mesmo endereço da API: o cookie de sessão funciona sem configuração de CORS.
  - Qualquer caminho em `/painel/*` abre o `index.html` (as rotas são do navegador); arquivos com hash em `assets/` têm cache longo; `index.html` sem cache.
  - Cabeçalhos: `Content-Security-Policy` só com `'self'` (nada de CDN, fonte ou script de fora), `frame-ancestors 'none'`, `nosniff`, `no-referrer`. Valem só para o painel, não para as rotas da API.
  - Sem build, `/painel` responde 503 com a instrução.
- Chamadas à API por `api()` (`apps/admin/src/api.ts`): mesma origem, resposta validada com o schema Zod de `@hub/shared`. Um 401 fora do login devolve à tela de entrar com o aviso "Sua sessão terminou".
- Sessão (`apps/admin/src/session.tsx`): ao abrir, `GET /auth/me` decide entre login e painel. O cookie é `httpOnly`; o painel nunca guarda token nem senha (nada em `localStorage`).
- Menu por perfil (`apps/admin/src/menu.ts`), seguindo a tabela "Perfis do painel"; páginas só de admin nem são montadas para os outros perfis. Isso só esconde: a permissão de verdade é checada na API.

## Módulos de jogo

Um **tipo de jogo** (quiz, memória, arrastar e soltar…) é código. Um **jogo** é uma instância de um tipo com conteúdo próprio, cadastrada no painel.

Exemplo: o tipo `quiz` atende "Quiz dos Golpes Digitais", "Quiz para Crianças" etc. Criar um quiz novo não exige código; criar um tipo novo de jogo exige um pacote novo.

Cada pacote em `packages/games/<tipo>` exporta, por subpath:

| Export                      | Conteúdo                                          | Usado por           |
| --------------------------- | ------------------------------------------------- | ------------------- |
| `@hub/game-<tipo>/schema`   | Schemas Zod do conteúdo e da configuração do jogo | API, tablet, painel |
| `@hub/game-<tipo>/tablet`   | Componente React Native de jogar                  | tablet              |
| `@hub/game-<tipo>/admin`    | Componente React (web) de editar conteúdo         | painel              |
| `@hub/game-<tipo>/manifest` | id do tipo, nome, ícone, versão do formato        | todos               |

Os tipos disponíveis são registrados num registro central (no tablet e no painel). Um jogo cujo tipo o APK instalado não conhece aparece como "atualização necessária".

### Primeiro tipo: quiz em modo fliperama

- Joga até errar a primeira pergunta.
- Perguntas sorteadas sem repetição até esgotar o banco do jogo; depois, reembaralha.
- Ao terminar, o jogador digita um apelido de até 5 letras (filtrado) e a pontuação entra no ranking.
- Pontuação: 1 ponto por acerto, sem bônus por tempo e sem limite de tempo (decisão de 2026-12-16).
- Depois de cada resposta: mostra a certa e a explicação da pergunta; a pessoa segue quando terminar de ler.
- Formato da pergunta (`@hub/game-quiz/schema`): enunciado, sempre 4 alternativas (A, B, C e D; decisão de 2026-12-17), índice da certa e explicação obrigatória. Pergunta fora do formato é ignorada no tablet, sem derrubar o jogo.

### Partida no tablet

1. Tocar no cartão: o hub procura o tipo no registro (`apps/tablet/src/games/registry.ts`). Tipo desconhecido: tela "precisa de uma versão mais nova do aplicativo".
2. `PlayScreen` lê o conteúdo do SQLite e entrega ao módulo; grava o evento `started` quando a partida começa.
3. Fim da partida: grava o evento `finished` na hora (conta nas estatísticas com ou sem apelido) e abre o fim de jogo com a posição prevista no ranking "Este tablet".
4. Apelido no teclado próprio (A–Z, até 5); "Salvar" passa pelo filtro e põe a pontuação na fila; depois abre o ranking do jogo. Sem apelido ("Sair sem salvar" ou 2 minutos sem toque) a pontuação não entra no ranking. Zero acertos não tem ranking: só "Jogar de novo" ou voltar.
5. Sair no meio da partida não grava `finished` (fica como partida abandonada nas estatísticas).

## Ranking

- **Eterno:** não zera por período. Entradas só saem por moderação manual (ocultadas, não apagadas).
- **Moderação (ADR 0010):** admin e editor ocultam ou reexibem pela página Ranking do painel. A pontuação sai do "Geral" na hora e, na próxima sincronização, do "Este tablet" do aparelho que a gravou (`moderation` em `/sync/content`, só com as pontuações daquele tablet).
- Duas abas no tablet:
  - **Este tablet:** pontuações feitas no aparelho. Sempre disponível.
  - **Geral:** todos os tablets, consultado ao vivo na API. Fora da rede do Procon mostra uma mensagem dizendo que o ranking geral só está disponível na rede do Procon-ES.
- Um ranking por jogo.

## Filtro de apelidos

Função única em `packages/shared`, usada no tablet (antes de salvar) e na API (ao receber):

1. Normaliza: maiúsculas, remove acentos, troca números por letras (4→A, 0→O, 1→I, 3→E, 5→S, 7→T), colapsa letras repetidas.
2. Rejeita se algum termo da lista de bloqueio aparecer **dentro** do apelido. Termos curtos que aparecem em palavras inocentes (CU, PAU, ROLA) ficam numa segunda lista e só bloqueiam o apelido inteiro.
3. Só letras A–Z, de 1 a 5 caracteres.

O que escapar é removido pelo painel (admin ou editor).

## Modelo de dados (rascunho)

| Tabela                      | Campos principais                                                                                                                                                        |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `users`                     | id, username, password_hash, role (`admin` \| `editor` \| `viewer`), active, created_at                                                                                  |
| `devices`                   | id (uuid), name, token_hash, registered_at, last_sync_at, active                                                                                                         |
| `game_types`                | id (`quiz`…), name, schema_version                                                                                                                                       |
| `games`                     | id, slug, type_id, title, description, cover_asset_id, status (`active` \| `blocked` \| `hidden` \| `archived`), sort_order, config (jsonb), content_version, updated_at |
| `game_content`              | id, game_id, data (jsonb, validado pelo schema do tipo), sort_order, archived_at, updated_at                                                                             |
| `assets`                    | id, filename, mime, sha256, size, created_at                                                                                                                             |
| `scores`                    | id (uuid gerado no tablet), game_id, device_id, nickname, points, played_at, received_at, hidden_at, hidden_by                                                           |
| `play_events`               | id (uuid do tablet), game_id, device_id, kind (`started` \| `finished`), at                                                                                              |
| `sessions`                  | id (hash do token), user_id, created_at, expires_at, last_seen_at                                                                                                        |
| `device_registration_codes` | id, code_hash, device_name, created_by, created_at, expires_at, used_at, device_id                                                                                       |
| `content_version`           | contador global; sobe a cada alteração de jogo ou conteúdo                                                                                                               |
| `audit_log`                 | id, user_id, action, entity, entity_id, before (jsonb), after (jsonb), at                                                                                                |

Nenhuma tabela guarda dado pessoal de jogador. `users` guarda apenas os servidores que usam o painel.

## Sincronização

| Rota                               | Direção      | O quê                                                                                                 |
| ---------------------------------- | ------------ | ----------------------------------------------------------------------------------------------------- |
| `GET /health`                      | tablet → API | Detecta se está na rede do Procon                                                                     |
| `GET /sync/content?since=<versão>` | API → tablet | Jogos, estados, conteúdo alterado, manifesto de imagens e pontuações deste tablet moderadas no painel |
| `GET /assets/:sha256`              | API → tablet | Download de imagem (cache por hash)                                                                   |
| `POST /sync/scores`                | tablet → API | Lote de pontuações; `id` é o UUID do tablet, inserção com `ON CONFLICT DO NOTHING`                    |
| `POST /sync/events`                | tablet → API | Lote de eventos de uso, mesma lógica                                                                  |
| `GET /ranking/:gameId`             | tablet → API | Ranking geral ao vivo                                                                                 |

Os lotes são validados item a item. A API responde `accepted` (gravados, inclusive reenvios) e `rejected` (com motivo: dados inválidos, apelido bloqueado, jogo inexistente). O tablet tira os dois da fila; o que não veio em nenhuma das listas fica para a próxima vez ([ADR 0008](decisoes/0008-autenticacao-imagens-e-sincronizacao.md)).

Motivos de rejeição: `dados_invalidos`, `apelido_invalido`, `apelido_bloqueado`, `jogo_inexistente`, `id_conflitante` (UUID já gravado por outro tablet: sinal de bug no gerador de UUID, vai para o log) e `erro_gravacao` (o banco recusou só aquele item; os outros do lote são gravados).

**Versão do conteúdo:** toda alteração de jogo ou conteúdo no painel passa por `withContentVersion` (em `apps/api/src/db/content-version.ts`) e grava a versão na linha alterada; senão a mudança não chega aos tablets. Se o tablet pedir uma versão maior que a do servidor (banco restaurado de backup, tablet vindo de outro ambiente), a API manda tudo com `reset: true` e o tablet substitui o conteúdo local inteiro.

**No tablet (`apps/tablet/src/sync`):**

- `syncOnce` faz uma rodada, nesta ordem: `GET /health` → lotes de pontuações → lotes de eventos → `GET /sync/content` → imagens que faltam. Nunca lança erro; problemas vão para o `sync_log`.
- Um agendador só, no `App` (não numa tela): a cada 60 s e quando o app volta para a frente. Nunca duas rodadas ao mesmo tempo e no mínimo 20 s entre o início de duas.
- Orçamento por rodada: até 5 lotes de cada fila e 20 imagens (32 requisições no pior caso), bem abaixo do limite de 120 por minuto.
- Sem resposta da API (ou tempo esgotado): rodada termina como `offline`, sem mexer em nada. 429: termina como `throttled` e tenta na próxima.
- 401 ou 403: rodada para e a fila fica intacta; novas tentativas só a cada 15 min (o painel pode reativar o tablet). O hub mostra a mensagem certa para cada caso.
- Erro em uma parte (500, resposta fora do contrato) não impede as outras: a rodada sai como `partial`. Erro do próprio tablet (banco, disco) sai como `error`, não como "sem conexão".
- Lote em que a API não confirmou nenhum item não é reenviado na mesma rodada (evita laço).
- Imagem baixada tem tamanho e SHA-256 conferidos, é gravada em `<sha256>.part` e só então renomeada para `<documentos do app>/assets/<sha256>`. Se falhar, a tentativa é contada e ela espera 1, 2, 4… minutos (até 6 h) antes da próxima; as menos tentadas vão primeiro, então uma imagem com defeito não trava as outras.
- Leituras das telas passam pela mesma fila das gravações (`store.read`), para nunca ver um `reset` pela metade.

**Regras para o app do tablet:**

- Validar cada pontuação/evento com o schema de `packages/shared` antes de pôr na fila (item sem ID legível nunca sai dela).
- Enviar em lotes de no máximo 200 itens (acima disso a API responde 400 no lote todo).
- `jogo_inexistente` é definitivo: a pontuação é descartada.
- Imagem que responde 404 não impede aplicar o conteúdo; o jogo mostra sem a imagem.
- O manifesto de imagens vem completo a cada sincronização; o tablet baixa só os hashes que não tem.

## Registro de tablets

1. O admin gera um código de registro de uso único no painel.
2. Na primeira abertura, o tablet pede o endereço da API, o código e o PIN do quiosque (4 a 8 números, digitado duas vezes). Sem painel, o código sai do terminal (`registration-code`, ver `docs/ambiente.md`).
3. A API cria o registro do tablet (com um UUID gerado **pelo servidor**) e devolve o token do aparelho. No tablet, o token e o hash do PIN (SHA-256 com sal, 2000 rodadas) vão para o `expo-secure-store`; endereço da API, ID e nome do tablet vão para a tabela `meta`. O token é gravado por último: é ele que marca o tablet como registrado.
4. O admin pode desativar um tablet no painel; o token deixa de valer.

## Perfis do painel

| Ação                                                          | Admin | Editor | Observador |
| ------------------------------------------------------------- | :---: | :----: | :--------: |
| Ver estatísticas, ranking e jogos                             |  ✅   |   ✅   |     ✅     |
| Editar perguntas, imagens e textos dos jogos                  |  ✅   |   ✅   |     ❌     |
| Ocultar entrada do ranking                                    |  ✅   |   ✅   |     ❌     |
| Criar jogo (instância de tipo existente)                      |  ✅   |   ❌   |     ❌     |
| Mudar estado do jogo (ativo / bloqueado / oculto / arquivado) |  ✅   |   ❌   |     ❌     |
| Registrar e desativar tablets                                 |  ✅   |   ❌   |     ❌     |
| Gerenciar usuários                                            |  ✅   |   ❌   |     ❌     |
| Ver auditoria                                                 |  ✅   |   ❌   |     ❌     |
| Ver a situação do servidor (ADR 0012)                         |  ✅   |   ❌   |     ❌     |

O editor publica direto, sem aprovação. Permissões são checadas **na API**; o painel só esconde botões.

### Sessão do painel

- Login em `POST /auth/login`; cookie `hub_sessao` (`httpOnly`, `SameSite=Strict`). No banco fica só o hash do token.
- A sessão dura no máximo 12 h e cai depois de 2 h sem uso. Desativar o usuário, trocar o perfil ou redefinir a senha derruba as sessões abertas.
- Mesma resposta para usuário inexistente, senha errada e usuário desativado; 10 tentativas de login por minuto por IP.
- O primeiro admin é criado no terminal: `pnpm --filter @hub/api create-admin <usuario>`.
- Toda escrita do painel usa `withAudit` (`apps/api/src/services/audit.ts`): alteração e auditoria na mesma transação, e escrita sem auditoria é desfeita. Senha, hash, token e código de registro nunca vão para a auditoria.

### Logs

- Nunca registram corpo de requisição, senha, token, cookie ou código. Erros de banco vão para o log sem os valores da consulta.
- Registram o IP de cada requisição (decisão de 2026-12-15), útil para investigar abuso. Os logs devem ter retenção curta no servidor da Prodest.

### Rotas do painel

| Rota                                                                                                                                           | Perfis        |
| ---------------------------------------------------------------------------------------------------------------------------------------------- | ------------- |
| `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`, `POST /auth/password`                                                                 | todos         |
| `GET/POST /admin/users`, `PATCH /admin/users/:id`                                                                                              | admin         |
| `GET /admin/devices`, `POST /admin/devices/registration-codes`, `PATCH /admin/devices/:id`                                                     | admin         |
| `GET /admin/audit`                                                                                                                             | admin         |
| `POST /admin/assets` (PNG, JPEG ou WebP até 5 MB, formato conferido pelo conteúdo; metadados EXIF/XMP removidos, nome original não guardado)   | admin, editor |
| `GET /admin/assets/:sha256` (imagem para o painel)                                                                                             | todos         |
| `GET /admin/game-types`, `GET /admin/games` (`?archived=true` para os arquivados), `GET /admin/games/:id`                                      | todos         |
| `POST /admin/games` (nasce oculto)                                                                                                             | admin         |
| `PATCH /admin/games/:id`: título, descrição, público, capa                                                                                     | admin, editor |
| `PATCH /admin/games/:id`: `status` e `sortOrder`                                                                                               | admin         |
| `POST /admin/games/:id/content`, `PUT .../content/:itemId`, `POST .../content/:itemId/archive` (conteúdo validado pelo schema do tipo do jogo) | admin, editor |
| `GET /admin/games/:id/scores` (`?hidden=true` para as ocultadas)                                                                               | todos         |
| `POST /admin/scores/:id/hide`, `POST /admin/scores/:id/unhide` (ADR 0010)                                                                      | admin, editor |
| `GET /admin/stats?from=&to=` (datas locais, até 366 dias; padrão: últimos 30)                                                                  | todos         |

Respostas de `/admin/*` e `/auth/*` vão com `Cache-Control: no-store` (as imagens mantêm o cache próprio). No ranking do painel, o observador recebe só o dia da partida, sem a hora nem quem ocultou (ADR 0011).

As estatísticas são só contagens: partidas iniciadas, terminadas e abandonadas (iniciada sem `finished`), por jogo, por tablet e por dia (fuso `America/Sao_Paulo`), e pontuações salvas, média e recorde visível por jogo.

## Estados de um jogo

| Estado     | No hub                                         | Dados e ranking                  |
| ---------- | ---------------------------------------------- | -------------------------------- |
| `active`   | Aparece e abre                                 | Mantidos                         |
| `blocked`  | Aparece com cadeado, não abre                  | Mantidos                         |
| `hidden`   | Não aparece                                    | Mantidos                         |
| `archived` | Não aparece; some da lista principal do painel | Mantidos, restaurável pelo admin |

Tablets offline aplicam a mudança na próxima sincronização.
