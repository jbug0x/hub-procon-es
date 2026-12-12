---
paths:
  - "packages/games/**"
---

# Regras dos módulos de jogo

Cada tipo de jogo vive em `packages/games/<tipo>` e exporta, por subpath:

- `./manifest`: id do tipo, nome, ícone, `schemaVersion`.
- `./schema`: schemas Zod do conteúdo e da configuração. Sem dependência de React ou React Native.
- `./tablet`: componente React Native de jogar. Recebe conteúdo e configuração por props e devolve o resultado por callback (`onFinish({ points, ... })`). **Não** acessa rede, SQLite nem fila diretamente: isso é papel do hub.
- `./admin`: componente React (web) de editar o conteúdo. Recebe e devolve dados no formato do schema. Não chama a API diretamente.

Regras:

- Mudou o formato do conteúdo de forma incompatível → incrementar `schemaVersion` e manter leitura do formato anterior enquanto houver tablets com APK antigo.
- Um módulo nunca importa outro módulo de jogo.
- Conteúdo pensado para públicos diferentes (crianças, adultos, idosos) é o mesmo tipo com conteúdo diferente, não um módulo novo.
- Testar o schema com exemplos válidos e inválidos.
