# Progresso

Memória compartilhada entre máquinas e sessões. **Atualize ao final de cada sessão de trabalho.**

- Marque `[x]` o que terminou, mova itens entre seções e registre no histórico.
- Se parar algo pela metade, descreva em "Em andamento" exatamente onde parou e qual o próximo passo.

## Em andamento

### Apresentação de design (.pptx) + tipografia nova — INTERROMPIDO em 2026-12-11

Pedido do usuário: incrementar a tipografia e gerar uma **apresentação PowerPoint** (guardada no repositório) explicando o design e, principalmente, **o porquê de cada escolha**. A página HTML continua existindo como fonte das imagens.

**Já feito:**

- Tipografia nova definida e aplicada em `docs/design/identidade-visual.html`:
  - **Nunito** (títulos, 600–900): arredondada e amigável, boa leitura para crianças e idosos;
  - **Open Sans** (corpo, 400–700): a mesma do site do Procon-ES;
  - **Press Start 2P** (fliperama): só placar, apelidos e ranking, sempre grande.
- Fontes baixadas (autorizado pelo usuário) do repositório oficial `google/fonts` para `packages/ui/fonts/`, com as licenças OFL.
- Modo "só uma tela" na página: `identidade-visual.html#so=hub` (também `ranking`, `geral`, `fim`, `tipo`).
- Imagens geradas com o Edge headless em `docs/design/img/` (hub, ranking, geral, fim, tipo), escala 2x. Ainda têm uma sobra transparente na borda direita/inferior (não recortadas).

**Interrompido em:** instalação das ferramentas da apresentação numa pasta temporária (`npm install pptxgenjs sharp` + venv Python com `python-pptx`). Pode ter ficado instalado pela metade; a pasta é temporária e fora do repositório.

**Como continuar:**

1. Perguntar ao usuário se pode instalar as ferramentas (pptxgenjs e sharp via npm numa pasta temporária; LibreOffice **não** está instalado, mas o PowerPoint está — usar o PowerPoint via COM para exportar os slides em PNG e revisar).
2. Recortar as sobras das imagens de `docs/design/img/`.
3. Gerar `docs/design/identidade-visual.pptx` (16:9, em português), roteiro planejado:
   capa → objetivos (reconhecimento institucional, acessibilidade, quiosque, LGPD) → o site como ponto de partida (4 cores medidas) → azul (por quê) → dourado (por quê) → petróleo e rosa (por que o rosa é só detalhe: 3,7:1) → acerto e erro (nunca só cor: ✓ e ✕) → escalas completas → contrastes verificados → tipografia (as 3 fontes) → por que cada fonte → escala de tamanhos no tablet → padrões herdados do site → telas (hub, ranking, geral, fim de jogo) com justificativas → regras de uso → pendências.
   Texto dos slides em Calibri (abre igual em qualquer PC); a tipografia do hub aparece nas imagens.
4. Revisar os slides renderizados, atualizar `docs/design/identidade-visual.md` (seção Tipografia ainda cita só Open Sans) e registrar no histórico.

## Próximos passos

### Fase 0 — Estrutura do projeto

- [x] Definir stack e arquitetura (ver `docs/`)
- [x] Criar CLAUDE.md, regras, agentes e decisões
- [x] Criar o monorepo (pnpm + Turborepo, `tsconfig` base, lint/format)
- [x] Fixar versões de Node e pnpm; completar `docs/ambiente.md`
- [x] `infra/docker-compose.yml` com Postgres para desenvolvimento (testado: Postgres 18.7, saudável, porta só em 127.0.0.1)

### Fase 1 — Base de dados e API

- [ ] `packages/shared`: schemas Zod, tipos, filtro de apelidos (com testes)
- [ ] Schema Drizzle + primeira migration
- [ ] API: `/health`, registro de tablets, `/sync/*`, `/ranking/:gameId`
- [ ] API: autenticação do painel e permissões por perfil
- [ ] API: auditoria e upload de imagens

### Fase 2 — App do tablet

- [ ] Projeto Expo, build local de APK funcionando
- [ ] SQLite local, fila de sincronização, detecção da rede do Procon
- [ ] Tela de registro do tablet (endereço da API + código)
- [ ] Hub com grade de jogos e estados (ativo/bloqueado)
- [ ] Ranking com abas "Este tablet" e "Geral"
- [ ] Modo quiosque (lock task, volta ao hub por inatividade, saída com PIN)

### Fase 3 — Primeiro jogo: quiz fliperama

- [ ] `packages/games/quiz`: schema, tela de jogar, editor do painel, manifesto
- [ ] Modo fliperama (até errar) + apelido de 5 letras

### Fase 4 — Painel web

- [ ] Login e perfis (admin, editor, observador)
- [ ] Jogos: criar, editar conteúdo, mudar estado
- [ ] Moderação do ranking
- [ ] Estatísticas de uso
- [ ] Tablets e usuários
- [ ] Auditoria

### Fase 5 — Implantação

- [ ] Deploy no servidor da Prodest (docker-compose)
- [ ] Backup do Postgres combinado com a Prodest
- [ ] Assinatura do APK e procedimento de instalação nos tablets

## Futuro (fora do escopo atual)

- [ ] **Cloudflare Tunnel + Cloudflare Access**, se a Prodest liberar ([ADR 0003](docs/decisoes/0003-sem-tunel-inicialmente.md))
- [ ] Novos tipos de jogo: memória, arrastar e soltar
- [ ] Atualização do APK pela rede interna, sem reinstalar manualmente

## Pendências e dúvidas

- Versão do PostgreSQL no servidor da Prodest (local usa 18).
- Versão do Expo SDK e do JDK: definir no início da Fase 2 (tablets rodam o Android mais recente).
- Pontuação do quiz: só acertos ou bônus por tempo de resposta?
- Lista de bloqueio de palavrões: montar e revisar.
- Texto final da mensagem do ranking geral offline.
- Arquivo oficial da logo do Procon-ES (SVG ou PNG em alta) e da fonte Open Sans, para empacotar no app.
- Existe manual de marca do Procon-ES com códigos de cor oficiais? Se sim, recalcular a paleta.
- Layout próprio de cada jogo: combinar um a um (o hub já tem identidade definida, ADR 0007).

## Histórico

| Data       | O quê                                                                                                                                                            |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-11 | Definição da stack, arquitetura, decisões (ADRs 0001–0006) e estrutura de documentação                                                                           |
| 2026-12-11 | Fase 0: monorepo (pnpm 12, Turborepo, TS 6.0, ESLint com bloqueio de SDKs de terceiros, Prettier, Vitest), `packages/shared` inicial, docker-compose do Postgres |
| 2026-12-11 | Identidade visual do hub baseada no site do Procon-ES: paleta, contrastes e telas de exemplo em `docs/design/` (ADR 0007)                                        |
| 2026-12-11 | Tipografia nova (Nunito + Open Sans + Press Start 2P) em `packages/ui/fonts`; imagens das telas; apresentação .pptx interrompida (ver "Em andamento")            |
