# Progresso

Memória compartilhada entre máquinas e sessões. **Atualize ao final de cada sessão de trabalho.**

- Marque `[x]` o que terminou, mova itens entre seções e registre no histórico.
- Se parar algo pela metade, descreva em "Em andamento" exatamente onde parou e qual o próximo passo.

## Em andamento

**Fase 5 — Implantação. No ar desde 2026-12-18 em `http://10.243.155.57` (`PROSRVPRAPP02`), versão `757011d`.** Feito: administrador, jogos e perguntas carregados, tablet de teste registrado, página Servidor no painel. Falta: cópia do backup para fora do servidor, assinatura definitiva do APK e instalação nos tablets do público. Roteiro em `infra/producao/README.md`.

## Próximos passos

### Fase 0 — Estrutura do projeto

- [x] Definir stack e arquitetura (ver `docs/`)
- [x] Criar CLAUDE.md, regras, agentes e decisões
- [x] Criar o monorepo (pnpm + Turborepo, `tsconfig` base, lint/format)
- [x] Fixar versões de Node e pnpm; completar `docs/ambiente.md`
- [x] `infra/docker-compose.yml` com Postgres para desenvolvimento (testado: Postgres 18.7, saudável, porta só em 127.0.0.1)

### Fase 1 — Base de dados e API

- [x] `packages/shared`: schemas Zod, tipos, filtro de apelidos (com testes)
- [x] Decisões da Fase 1 registradas ([ADR 0008](docs/decisoes/0008-autenticacao-imagens-e-sincronizacao.md))
- [x] Schema Drizzle + primeira migration (`apps/api/drizzle/0000_inicial.sql`, testada contra Postgres real)
- [x] API: `/health`, registro de tablets, `/sync/*`, `/ranking/:gameId`
  - [x] Esqueleto Fastify 5 (validação Zod, erros padronizados, logs sem tokens) e `GET /health`
  - [x] Registro de tablets (`POST /devices/register`, `GET /devices/me`), token por aparelho e limite de requisições
  - [x] Sincronização: `POST /sync/scores`, `POST /sync/events`, `GET /sync/content`, `GET /assets/:sha256` (revisada pelo agente revisor-sync)
  - [x] `GET /ranking/:gameId` (eterno, sem entradas ocultadas, empate para quem fez antes; 404 para jogo oculto/arquivado)
  - [x] Rota do painel para gerar o código de registro
- [x] API: autenticação do painel e permissões por perfil (sessão em cookie, argon2, usuários e tablets pelo admin, `create-admin`)
- [x] API: auditoria e upload de imagens

### Fase 2 — App do tablet

- [x] Ambiente Android (Android Studio, SDK em `D:\Android\Sdk`, variáveis)
- [x] `packages/ui`: paleta, papéis de cor, tipografia, medidas e variáveis CSS (testes conferem com o documento e os contrastes)
- [x] Projeto Expo (SDK 58, RN 0.88), build local de APK funcionando e instalado no tablet de teste (Positivo Vaio TL12, Android 15)
- [x] SQLite local: conteúdo, fila de pontuações e eventos, ranking local, log (sincronização e detecção da rede ficam na etapa 6)
- [x] Sincronização e detecção da rede do Procon (rodada a cada 60 s e ao voltar ao app; revisada pelo agente revisor-sync)
- [x] Tela de registro do tablet (endereço da API, código e PIN do quiosque) e comando `registration-code` na API
- [x] Hub com grade de jogos e estados (ativo/bloqueado), público do jogo (campo novo na API) e comando `sample-games`
- [x] Ranking com abas "Este tablet" e "Geral" (botão na faixa do hub, escolha do jogo, "aguardando envio")
- [x] Modo quiosque (fixação de tela, volta ao hub por inatividade, saída com 5 toques na marca + PIN, modo manutenção)
- [x] Revisão final da fase 2 pelos agentes revisor-lgpd e revisor-sync; achados corrigidos ou registrados abaixo

### Fase 3 — Primeiro jogo: quiz fliperama ✅ (concluída em 2026-12-17)

- [x] `packages/games/quiz`: schema, lógica da partida, tela de jogar, manifesto (editor do painel vai para a fase 4, com o painel)
- [x] Modo fliperama (até errar) + apelido de 5 letras (fim de jogo, registro de tipos no tablet, 40 perguntas de exemplo no `sample-games`)
  - **Pontuação decidida (2026-12-16):** só acertos, 1 ponto por resposta certa, sem bônus por tempo (bom também para idosos e crianças, sem pressa).
  - **4 alternativas sempre (A, B, C e D), decidido em 2026-12-17.** A ordem não é sorteada: quem cadastra varia a posição da certa.
- [x] Trocar endereço da API no modo manutenção (sem registrar de novo)
- [x] Registrar em outro servidor no modo manutenção (código do servidor novo, mantém o PIN, avisa e descarta pontuações não enviadas) sem limpar os dados do app
- [x] Voltar sem código para um servidor já usado (registros guardados no armazenamento seguro, conferidos com `/devices/me` antes de trocar)
- [x] Revisão LGPD da fase 3: nada bloqueante; aplicada a recomendação de conferir `GET /health` sem token antes de mandar o token ao endereço novo
  - **Regra da revisão da fase 2, resolvida com o usuário em 2026-12-16:** o evento `finished` é gravado no fim da partida, antes do apelido; sem apelido (saiu ou 2 min sem toque) a partida conta nas estatísticas mas não entra no ranking. Cada toque no teclado reinicia os 2 minutos.

### Fase 4 — Painel web ✅ (concluída em 2026-12-18)

- **Decisões do usuário (2026-12-17):**
  - Moderação chega ao ranking "Este tablet": a sincronização manda ao tablet os IDs das pontuações dele que foram ocultadas (precisa de ADR, etapa 4).
  - O painel é servido pela própria API, em `/painel` (mesmo endereço, cookie de sessão sem configuração extra).
  - Estatísticas: partidas por jogo (iniciadas, terminadas, abandonadas) por período, por tablet (com última sincronização), por dia (gráfico) e pontuações (média, recorde, apelidos salvos).
  - Visual feito direto no navegador, seguindo a identidade visual existente.
- [x] Etapa 1: base do painel (`apps/admin`, React + Vite + React Router, cores e fontes de `@hub/ui` empacotadas), servido pela API em `/painel` com CSP só `'self'`
- [x] Etapa 2: login, sair, trocar a própria senha, aviso de sessão encerrada e menu por perfil (admin, editor, observador)
- [x] Etapa 3: lista de jogos (com arquivados à parte), criar jogo (só admin, nasce oculto), ficha com título, descrição, público, capa e estado (estado só admin); editor de perguntas do `@hub/game-quiz/admin` (4 alternativas, a certa, explicação, lista compacta com busca e 25 por página, pré-visualização e arquivar; sem reordenar, porque o tablet sorteia as perguntas). Toda escrita gera versão de conteúdo e auditoria na mesma transação
- [x] Etapa 4: página Ranking (por jogo, abas "No ranking" e "Ocultadas", com o tablet que gravou), ocultar com confirmação e reexibir (admin e editor); a sincronização avisa o tablet dono e a pontuação sai do ranking "Este tablet" (ADR 0010)
- [x] Etapa 5: página Estatísticas (todos os perfis): período de 7/30/90 dias ou datas livres (até 366), totais (iniciadas, terminadas, abandonadas, apelidos salvos), gráfico de partidas por dia com tabela, por jogo (média e recorde sem as ocultadas) e por tablet (com a última sincronização). Dias no fuso de Brasília
- [x] Etapa 6 (só admin): Tablets (gerar código de registro mostrado uma vez, renomear, desativar com confirmação, reativar, aviso de 7+ dias sem sincronizar), Usuários (criar com perfil explicado, trocar perfil, nova senha, desativar/reativar; o próprio usuário não se altera) e Auditoria (quem, o quê e quando em português, campos alterados antes → depois, paginação). Usa as rotas da fase 1, sem mudança na API
- [x] Etapa 7: revisão LGPD da fase 4 (revisor-lgpd), nada bloqueante. Corrigido: a API tira os metadados EXIF/XMP das imagens (podiam ter GPS) e não guarda o nome original do arquivo; `Cache-Control: no-store` no painel; observador vê só o dia das partidas e não vê quem ocultou. Decidido com o usuário: retenção por tempo indeterminado (ADR 0011)

### Fase 5 — Implantação

- [x] Compose de produção em `infra/producao` (imagem única da API + painel, migrations antes da API, Postgres 18 sem porta exposta, containers só leitura, backup diário) e roteiro de instalação no Ubuntu; testado localmente
- [x] **No ar em 2026-12-18:** servidor `PROSRVPRAPP02` (10.243.155.57, Ubuntu 26.04.1, 1 vCPU, 3,3 GB). DNS configurado, atualizações de segurança pelo espelho da Prodest, Docker 29 do Ubuntu, versão `58147f6`, backup diário às 2h30 em `/var/backups/hub-procon-es`. Painel em `http://10.243.155.57/painel`
- [x] Primeiro administrador no servidor (`joao.bispo`, criado pelo usuário no próprio terminal); jogos e as 120 perguntas carregados com `sample-games`
- [x] Tablet de teste registrado no servidor (`http://10.243.155.57`) e no desenvolvimento, alternando pelo modo manutenção sem código
- [x] Página **Servidor** no painel (só admin, ADR 0012): `status.py` no cron do root a cada 5 min grava o resumo, a API lê por volume só leitura (`GET /admin/server`) e calcula os alertas. **No ar na Prodest** (versão `757011d`, conferida pelo usuário em 2026-12-18)
- [ ] Backup do Postgres combinado com a Prodest
- [ ] Assinatura do APK e procedimento de instalação nos tablets
- [ ] Checklist de implantação: `COOKIE_SECURE=true` quando houver HTTPS; rodar `create-admin`/`reset-password` só no terminal, nunca com a saída indo para um log guardado (mostram a senha provisória)

## Futuro (fora do escopo atual)

- [ ] **Cloudflare Tunnel + Cloudflare Access**, se a Prodest liberar ([ADR 0003](docs/decisoes/0003-sem-tunel-inicialmente.md))
- [ ] Novos tipos de jogo: memória, arrastar e soltar
- [ ] Atualização do APK pela rede interna, sem reinstalar manualmente

## Pendências e dúvidas

- **Revisar as 120 perguntas de exemplo** (30 por quiz, em `apps/api/src/scripts/sample-games/questions.ts`) com a equipe do Procon-ES antes de usar fora do desenvolvimento. As 80 mais novas citam regras que mudam com o tempo (Decreto do SAC, Anatel, ANAC, CMED, súmulas do STJ): conferir se continuam valendo.

- **Retenção dos logs da API na Prodest:** os logs guardam o IP de cada requisição (decisão do usuário em 2026-12-15: manter, para investigar abuso). Combinar com a Prodest que sejam guardados por pouco tempo.
- **Endereço fora da rede ao registrar ou trocar a API (revisão LGPD da fase 3):** hoje o token/código vai para qualquer host que responda como a API do Hub. Quando soubermos o endereço da Prodest, avisar ("parece fora da rede do Procon-ES, continuar?") para hosts que não sejam IP privado, localhost ou o domínio interno; com HTTPS, exigir https fora de IP privado. Se houver suspeita de vazamento, revogar o tablet no painel.
- **Servidor sem internet nem espelho do Docker Hub:** a imagem é montada na máquina de desenvolvimento e copiada por `scp` (roteiro). Pedir à Prodest um espelho Docker no Nexus facilitaria. Avisar a Prodest que o DNS e o repositório de segurança foram ajustados à mão (o Ansible pode desfazer).
- **Cópia do backup para fora do servidor:** hoje fica só em `/var/backups/hub-procon-es` no próprio servidor.
- **Nome na rede interna para a API:** pedir à Prodest um nome (DNS interno) em vez de IP; troca de IP fica transparente para os tablets e prepara o HTTPS.
- **HTTPS no servidor da Prodest:** sem TLS, a senha do painel trafega aberta na rede interna e o cookie não pode ser `Secure`. Ao ter certificado, ligar `COOKIE_SECURE=true`.
- HTTP liberado no app para qualquer endereço (provisório, ADR 0009). Quando soubermos o endereço da API na Prodest, restringir só a ele (`network_security_config`); com HTTPS, remover.
- Com `nodeLinker: hoisted`, um app consegue importar pacote que não declarou. Avaliar uma regra de lint para isso (achado da revisão LGPD).
- Keystore definitivo do APK (hoje assinado com a chave de depuração). Guardar fora do git, com cópia segura.
- Logo oficial do Procon-ES para o ícone do app e a abertura (hoje ícones padrão do Expo).
- Preparar cada tablet: senha de bloqueio de tela e "pedir senha antes de liberar" a fixação (ADR 0009).
- Bloqueio de tentativas do PIN do quiosque só vale enquanto o app está aberto (reiniciar zera). Baixo risco com a tela fixada; se quiser mais forte, guardar o bloqueio no SQLite.
- Lista de bloqueio de palavrões: versão **provisória** em `packages/shared/src/nickname/blocklist.ts`, precisa de revisão do Procon-ES.
- Texto final da mensagem do ranking geral offline.
- Arquivo oficial da logo do Procon-ES (SVG ou PNG em alta) e da fonte Open Sans, para empacotar no app.
- Existe manual de marca do Procon-ES com códigos de cor oficiais? Se sim, recalcular a paleta.
- Layout próprio de cada jogo: combinar um a um (o hub já tem identidade definida, ADR 0007).
- A ADR 0004 diz que o ID do tablet é gerado pelo app; na implementação ele é gerado pelo servidor no registro (continua um UUID aleatório, sem impacto na LGPD). Registrar numa ADR nova quando houver outra decisão sobre tablets.

## Histórico

| Data       | O quê                                                                                                                                                                                                                                                                                                                                                                                            |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 2026-12-11 | Definição da stack, arquitetura, decisões (ADRs 0001–0006) e estrutura de documentação                                                                                                                                                                                                                                                                                                           |
| 2026-12-11 | Fase 0: monorepo (pnpm 12, Turborepo, TS 6.0, ESLint com bloqueio de SDKs de terceiros, Prettier, Vitest), `packages/shared` inicial, docker-compose do Postgres                                                                                                                                                                                                                                 |
| 2026-12-11 | Identidade visual do hub baseada no site do Procon-ES: paleta, contrastes e telas de exemplo em `docs/design/` (ADR 0007)                                                                                                                                                                                                                                                                        |
| 2026-12-11 | Tipografia nova (Nunito + Open Sans + Press Start 2P) em `packages/ui/fonts`; imagens das telas; apresentação .pptx interrompida (ver "Em andamento")                                                                                                                                                                                                                                            |
| 2026-12-14 | Apresentação `docs/design/identidade-visual.pptx` (21 slides com o porquê de cada escolha); tipografia documentada em `identidade-visual.md`                                                                                                                                                                                                                                                     |
| 2026-12-14 | Fase 1, etapa 1: `packages/shared` com schemas Zod dos contratos, filtro de apelidos e lista de bloqueio provisória (16 testes); ADR 0008                                                                                                                                                                                                                                                        |
| 2026-12-15 | Fase 1, etapa 2: `apps/api` com Drizzle 0.45 + pg; schema das 12 tabelas, migration inicial, contador de versão do conteúdo, testes do banco em `hub_test`                                                                                                                                                                                                                                       |
| 2026-12-15 | Fase 1, etapa 3: esqueleto da API (Fastify 5 + fastify-type-provider-zod), configuração validada, `GET /health` com checagem do banco                                                                                                                                                                                                                                                            |
| 2026-12-15 | Fase 1, etapa 4: registro de tablets com código de uso único (24 h), token só como hash, 401/403 para token inválido/tablet desativado, limite de 10 tentativas/min no registro                                                                                                                                                                                                                  |
| 2026-12-15 | Fase 1, etapa 5: sincronização idempotente (lotes item a item, conflito de UUID entre tablets, fallback item a item em erro de banco), `/sync/content` com `reset`, download de imagens; `withContentVersion` obrigatório para alterar jogos                                                                                                                                                     |
| 2026-12-15 | Fase 1, etapa 6: ranking geral `GET /ranking/:gameId` com limite (padrão 50, máx. 100)                                                                                                                                                                                                                                                                                                           |
| 2026-12-15 | Fase 1, etapa 7: login do painel (sessão em cookie, argon2id), permissões por perfil na API, auditoria obrigatória na mesma transação, usuários/tablets/auditoria pelo admin, upload de imagens, comando `create-admin`                                                                                                                                                                          |
| 2026-12-15 | Fase 2 planejada (ADR 0009: Expo SDK 58, quiosque por fixação de tela, PIN por tablet). Ambiente Android preparado nesta máquina                                                                                                                                                                                                                                                                 |
| 2026-12-15 | Fase 2, etapa 2: `packages/ui` com os tokens da identidade visual (nomes em inglês no código, mapeados aos do documento)                                                                                                                                                                                                                                                                         |
| 2026-12-15 | Fase 2, etapa 3: `apps/tablet` no Expo SDK 58 (horizontal, fontes embutidas, só permissão de rede, sem backup na nuvem), fontes estáticas por peso, primeiro APK local instalado no tablet. pnpm com `nodeLinker: hoisted` por causa do build nativo no Windows                                                                                                                                  |
| 2026-12-15 | Fase 2, etapa 4: banco local do tablet (expo-sqlite + Drizzle, migrations embutidas, gravações em fila com transação manual), 15 testes em Node com `node:sqlite`                                                                                                                                                                                                                                |
| 2026-12-15 | Fase 2, etapa 5: registro do tablet (cliente da API com tempo limite, PIN com hash no armazenamento seguro, tela de registro), comando `registration-code` na API; 38 testes no tablet                                                                                                                                                                                                           |
| 2026-12-16 | Fase 2, etapa 6: sincronização do tablet (fila, conteúdo, imagens com conferência de hash e espera crescente, agendador único sem rodadas simultâneas, status no hub), revisada pelo revisor-sync; barra de tarefas escondida (expo-navigation-bar); permissões de biometria bloqueadas; testado no tablet com e sem API; 54 testes no tablet                                                    |
| 2026-12-16 | Fase 2, etapa 7: hub no padrão do mockup (cabeçalho, selo de sincronização, grade com capas, público e bloqueado), campo `audience` no jogo (API e tablet), comando `sample-games`; tela provisória ao abrir um jogo; 63 testes no tablet                                                                                                                                                        |
| 2026-12-16 | Fase 2, etapa 8: tela de ranking (pódio + lista, "Este tablet" do banco local com "aguardando envio", "Geral" ao vivo com mensagem fora da rede); 66 testes no tablet                                                                                                                                                                                                                            |
| 2026-12-16 | Fase 2, etapa 9: modo quiosque (módulo nativo local em Kotlin para a fixação de tela, volta ao hub após 2 min, 5 toques na marca + PIN com limite de tentativas, modo manutenção); testado no tablet; 71 testes no tablet                                                                                                                                                                        |
| 2026-12-16 | Fase 2 revisada (revisor-lgpd e revisor-sync): log local sem texto completo de erros; público e estado desconhecidos não travam APK antigo; ranking sem piscar e sem carregando eterno; mensagem própria para erro da API no "Geral" com espera de 4 s; pedido de fixação sem repetir na hora; `updatedAt` automático na API. Pendências da moderação local e da regra para jogos registradas    |
| 2026-12-16 | Fase 3: pacote `@hub/game-quiz` (schema com 4 alternativas A–D, sorteio sem repetir, 1 ponto por acerto, explicação após cada resposta), registro de tipos no tablet, fim de jogo com teclado de apelido e posição prevista, 40 perguntas de exemplo; 74 testes no tablet, 13 no quiz                                                                                                            |
| 2026-12-17 | Tablet: "Trocar endereço da API" no modo manutenção (testa `GET /devices/me` com o token e confere o `deviceId` antes de salvar; mantém registro, fila e ranking). Schema `deviceMeResponseSchema` no shared                                                                                                                                                                                     |
| 2026-12-17 | Fase 3 concluída: quiz com 4 alternativas (A–D) e 40 perguntas reescritas; troca de endereço confere `/health` sem token antes de mandar o token (revisão LGPD sem bloqueantes); testado no tablet                                                                                                                                                                                               |
| 2026-12-17 | Fase 4, etapa 1: `apps/admin` (React + Vite), API serve o painel em `/painel` (cache, CSP só do próprio servidor, aviso sem build); 4 testes no painel, 10 novos na API                                                                                                                                                                                                                          |
| 2026-12-17 | Fase 4, etapa 2: login no painel, sessão por `/auth/me`, trocar senha, sair, menu por perfil; 8 testes no painel                                                                                                                                                                                                                                                                                 |
| 2026-12-17 | `pnpm dev` sobe o ambiente inteiro (Docker, Postgres, migrations, túnel do adb, API com recarga e painel)                                                                                                                                                                                                                                                                                        |
| 2026-12-17 | Fase 4, etapa 3: rotas `/admin/games*` (listar, ficha, criar, alterar, perguntas: criar, editar, arquivar) validadas pelo schema do tipo de jogo, `withAuditedContent` (auditoria + versão numa transação), `/admin/assets/:sha256` para o painel; editor do quiz em `@hub/game-quiz/admin`; páginas Jogos e ficha do jogo; 14 testes novos na API, 11 no quiz                                   |
| 2026-12-17 | Mais 20 perguntas de exemplo por quiz (30 em cada, 120 no total), com a resposta certa distribuída por igual entre A–D; carregadas no banco local com `sample-games --atualizar`                                                                                                                                                                                                                 |
| 2026-12-17 | Painel: botão "Arquivar jogo" (só admin, com confirmação) para remover um jogo, e "Restaurar jogo" nos arquivados (volta oculto); "Arquivado" saiu da lista de estados da ficha                                                                                                                                                                                                                  |
| 2026-12-17 | Fase 4, etapa 4: moderação do ranking (ADR 0010). API: `scores.moderation_version`, rotas `/admin/games/:id/scores` e `/admin/scores/:id/hide                                                                                                                                                                                                                                                    | unhide`, `moderation`em`/sync/content`só com as pontuações do tablet. Tablet:`hidden_at` local, ranking e posição sem as ocultadas. Página Ranking no painel. Revisada pelo revisor-sync (migração do tablet zera a versão do conteúdo). 4 testes novos na API, 4 no tablet |
| 2026-12-17 | Fase 4, etapa 5: estatísticas. `GET /admin/stats?from=&to=` (todos os perfis, só contagens), página Estatísticas com gráfico por dia. 3 testes novos na API                                                                                                                                                                                                                                      |
| 2026-12-18 | Fase 4, etapa 6: páginas Tablets, Usuários e Auditoria no painel (só admin), textos da auditoria em `apps/admin/src/audit-text.ts` (3 testes). Sem mudança na API                                                                                                                                                                                                                                |
| 2026-12-18 | Fase 4, etapa 7: revisão LGPD do painel. Metadados EXIF/XMP removidos das imagens na API (sem dependência nova, 4 testes), nome neutro do arquivo, `no-store` no painel, observador sem hora nem `hiddenBy` no ranking; ADR 0011 (retenção indeterminada). **Fase 4 concluída**                                                                                                                  |
| 2026-12-18 | Fase 5: `infra/producao` (Dockerfile da API com o painel, compose com Postgres 18 e migrations, `.env.example`, `backup.sh`, roteiro). `tsx` virou dependência de produção da API. Testado localmente: migrations, saúde, painel, `create-admin` e backup                                                                                                                                        |
| 2026-12-18 | Fase 5: Hub no ar no `PROSRVPRAPP02` (10.243.155.57). DNS e repositório de segurança corrigidos, 196 pacotes atualizados e reinício, Docker instalado, imagem copiada (servidor sem internet), backup diário agendado. Roteiro atualizado com o caminho sem internet                                                                                                                             |
| 2026-12-18 | Tablet: "Registrar em outro servidor" no modo manutenção (`switchServer`: só limpa depois que o servidor novo aceita o código; apaga jogos, perguntas, manifesto, pontuações e eventos; mantém PIN e log; token gravado antes da limpeza). `serverEpoch` no banco local impede uma rodada do servidor antigo de gravar depois da troca. `pendingCounts` para o aviso. Exige APK novo nos tablets |
| 2026-12-18 | Tablet: servidores guardados (`saved-servers.ts`, chave `hub.savedServers` no armazenamento seguro, até 10). "Voltar para um servidor já usado" (`returnToServer`: `/health` sem token, `/devices/me` com o token guardado; 401/403 ou outro `deviceId` esquece o registro). Registro atual guardado antes de cada troca (cobre tablets registrados antes desta versão)                          |
| 2026-12-18 | Página Servidor (ADR 0012): `infra/producao/status.py` (coletor, só biblioteca padrão), schema `serverStatusFileSchema`/`adminServerStatusSchema` no shared, `GET /admin/server` (só admin, alertas em `services/server-status.ts`), `ServerPage` no painel, volume `/var/lib/hub-procon-es/status` só leitura no compose                                                                        |
| 2026-12-18 | Página Servidor no ar na Prodest (versão `757011d`): backup antes, `status.py` no cron a cada 5 min, compose com a pasta do resumo só leitura. Conferida pelo usuário                                                                                                                                                                                                                            |
