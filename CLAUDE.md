# Hub Procon-ES

Hub de minigames educativos sobre direito do consumidor, para os tablets internos do Procon-ES.
**Não é público:** o APK é instalado manualmente nos tablets do órgão e todo o backend roda nos servidores da Prodest.

Idioma do projeto: **português (pt-BR)** em documentação, textos de interface, commits e comentários.
Nomes de código (variáveis, funções, arquivos) em inglês.

## Ao iniciar uma sessão

1. Leia [PROGRESSO.md](PROGRESSO.md) para saber o que está feito, em andamento e pendente.
2. Para entender o desenho do sistema, leia [docs/arquitetura.md](docs/arquitetura.md).
3. Antes de mudar algo que contrarie uma decisão, leia [docs/decisoes/](docs/decisoes/) e converse com o usuário primeiro.
4. Antes de mexer em qualquer interface (tablet ou painel), leia [docs/design/identidade-visual.md](docs/design/identidade-visual.md). Cores só via tokens de `packages/ui`.

Ao encerrar um trabalho, **atualize o PROGRESSO.md** (o desenvolvimento acontece em várias máquinas; esse arquivo é a memória compartilhada).

## Stack

| Parte            | Tecnologia                                       |
| ---------------- | ------------------------------------------------ |
| Linguagem        | TypeScript (strict) em tudo                      |
| Monorepo         | pnpm workspaces + Turborepo                      |
| App do tablet    | Expo / React Native, APK gerado **localmente**   |
| Painel web       | React + Vite                                     |
| API              | Node + Fastify                                   |
| Banco            | PostgreSQL (servidor da Prodest)                 |
| ORM / migrations | Drizzle                                          |
| Validação        | Zod, schemas compartilhados em `packages/shared` |

## Estrutura

```
apps/
  tablet/    App Expo (hub + jogos), offline-first
  admin/     Painel web (admin, editor, observador)
  api/       API Fastify, única porta de entrada para o banco
packages/
  shared/    Tipos, schemas Zod, constantes, filtro de apelidos
  ui/        Componentes visuais compartilhados
  games/     Módulos de jogo (um pacote por tipo de jogo)
infra/       docker-compose (Postgres, API) e scripts de deploy
docs/        Arquitetura, ambiente, decisões (ADRs)
```

## Regras de ouro (não negociáveis)

1. **LGPD: nenhum dado pessoal.** Nunca coletar nome, CPF, e-mail, telefone, foto, localização ou identificadores do aparelho (IMEI, serial, ID de anúncio). O jogador informa só um apelido livre de até 5 letras, que não é ligado a ninguém.
2. **Nenhum serviço de terceiro.** Sem Firebase, Google Analytics, Sentry em nuvem, CDNs, fontes remotas ou EAS Build/Update. Tudo empacotado e hospedado internamente. Adicionar qualquer dependência que faça chamada de rede externa exige decisão registrada.
3. **O tablet nunca fala com o banco.** Só com a API. A porta do Postgres nunca é exposta.
4. **Offline-first.** O app do tablet funciona 100% sem rede. Pontuações vão para uma fila local e só sincronizam quando a API interna responde (rede do Procon).
5. **Sincronização idempotente.** Toda pontuação tem um UUID gerado no tablet; reenvios não duplicam.
6. **Nada é apagado de verdade.** Jogos e entradas de ranking são arquivados/ocultados (soft delete), preservando estatísticas.
7. **Toda alteração no painel gera registro de auditoria** (quem, o quê, quando).
8. **Apelidos passam pelo filtro de palavrões** no tablet e de novo na API (mesma função, de `packages/shared`).

## Comandos

Todos na raiz do repositório:

| Comando                              | O quê                                                                           |
| ------------------------------------ | ------------------------------------------------------------------------------- |
| `pnpm install`                       | Instala dependências de todo o monorepo                                         |
| `pnpm dev`                           | Sobe tudo: Docker, Postgres, migrations, túnel do tablet, API e painel          |
| `pnpm check`                         | Formatação + typecheck + lint + testes (antes de commitar; exige Docker aberto) |
| `pnpm typecheck` / `lint` / `test`   | Cada verificação isolada, via Turborepo                                         |
| `pnpm format`                        | Formata tudo com Prettier                                                       |
| `pnpm db:up` / `db:down` / `db:logs` | Postgres local (exige `infra/.env` e Docker aberto)                             |
| `pnpm db:generate` / `db:migrate`    | Gera migration nova a partir do schema / aplica as pendentes                    |

Para rodar algo num pacote só: `pnpm --filter @hub/shared test`.

O ESLint bloqueia imports de SDKs de terceiros (Firebase, Sentry, analytics, EAS Update…), ver `eslint.config.mjs`. Não desative essa regra.

## Convenções

- Commits no padrão Conventional Commits, em português: `feat(api): adiciona rota de sincronização`.
- Mudança de schema do banco = nova migration do Drizzle, nunca editar migration já aplicada.
- Regras específicas por área ficam em `.claude/rules/` e são carregadas conforme o arquivo editado.
- Ambiente de desenvolvimento: Windows. Ver [docs/ambiente.md](docs/ambiente.md).
