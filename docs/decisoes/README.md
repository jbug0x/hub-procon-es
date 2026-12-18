# Registro de decisões (ADRs)

Cada arquivo registra uma decisão de arquitetura: contexto, decisão e consequências.

- Numeração sequencial (`0001-…`, `0002-…`), nunca reaproveitada.
- Uma decisão não é editada depois de aceita: se mudar, cria-se uma nova que a **substitui** e a antiga é marcada como `Substituída por NNNN`.
- Status possíveis: `Proposta`, `Aceita`, `Substituída por NNNN`, `Descartada`.

| #                                                    | Decisão                                                            | Status |
| ---------------------------------------------------- | ------------------------------------------------------------------ | ------ |
| [0001](0001-stack-typescript-monorepo.md)            | Stack TypeScript em monorepo                                       | Aceita |
| [0002](0002-postgres-proprio-na-prodest.md)          | Postgres próprio na Prodest em vez de Supabase                     | Aceita |
| [0003](0003-sem-tunel-inicialmente.md)               | Sem túnel externo na primeira versão                               | Aceita |
| [0004](0004-lgpd-sem-dados-pessoais.md)              | Nenhum dado pessoal e nenhum serviço de terceiro                   | Aceita |
| [0005](0005-offline-first-com-fila.md)               | App offline-first com fila de sincronização                        | Aceita |
| [0006](0006-jogos-como-modulos.md)                   | Jogos como módulos num único APK                                   | Aceita |
| [0007](0007-identidade-visual-do-site.md)            | Identidade visual baseada no site institucional                    | Aceita |
| [0008](0008-autenticacao-imagens-e-sincronizacao.md) | Sessão do painel, imagens em disco e detalhes da sincronização     | Aceita |
| [0009](0009-app-do-tablet.md)                        | App do tablet: Expo SDK 58, quiosque por fixação de tela e PIN     | Aceita |
| [0010](0010-moderacao-do-ranking.md)                 | Moderação do ranking chega ao tablet pela sincronização            | Aceita |
| [0011](0011-retencao-e-visao-do-observador.md)       | Retenção dos dados de jogo e o que o observador vê                 | Aceita |
| [0012](0012-pagina-do-servidor.md)                   | Página "Servidor" no painel, alimentada por um coletor no servidor | Aceita |
