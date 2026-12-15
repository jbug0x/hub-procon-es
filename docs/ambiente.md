# Ambiente de desenvolvimento

O desenvolvimento acontece em várias máquinas Windows. Este guia é o checklist para preparar uma máquina nova.

## Ferramentas

| Ferramenta                   | Versão                                 | Para quê               | Observação                                                  |
| ---------------------------- | -------------------------------------- | ---------------------- | ----------------------------------------------------------- |
| Git                          | qualquer recente                       | Versionamento          |                                                             |
| Node.js                      | **24 LTS** (`.nvmrc`)                  | Tudo                   | `engines` aceita só a 24.x                                  |
| pnpm                         | **12.29.0** (fixo em `packageManager`) | Gerenciador de pacotes | Qualquer pnpm 12 instalado troca sozinho para a versão fixa |
| Docker Desktop               | recente                                | Postgres local         | Precisa estar **aberto** para `pnpm db:up`                  |
| JDK                          | a definir na Fase 2                    | Build do APK           | Versão exigida pelo React Native do Expo escolhido          |
| Android SDK + platform-tools | a definir na Fase 2                    | Build do APK e `adb`   | Pelo Android Studio ou só command-line tools                |

Variáveis de ambiente necessárias para o build Android: `JAVA_HOME` e `ANDROID_HOME`.

### Versões fixadas e por quê

- **TypeScript 6.0** (não a 7): o `typescript-eslint` ainda não suporta o TypeScript 7. Reavaliar quando houver suporte.
- **ESLint 10**, Prettier 3, Turborepo 2, Vitest 5.
- **PostgreSQL 18** no ambiente local. Alinhar com a versão que a Prodest oferecer no servidor (pendência).
- **Android:** os tablets rodam a versão mais recente do Android, então podemos usar o Expo SDK mais novo na Fase 2.
- O pnpm 12 recusa versões de pacotes publicadas há pouco tempo (proteção contra ataques à cadeia de dependências). **Não** adicione exceções em `minimumReleaseAgeExclude`; se uma versão nova for barrada, use a anterior.

## Primeira vez numa máquina

```powershell
git clone https://github.com/jbug0x/hub-procon-es.git
```

```powershell
cd hub-procon-es; pnpm install
```

```powershell
Copy-Item infra/.env.example infra/.env
```

```powershell
Copy-Item apps/api/.env.example apps/api/.env
```

Os dois `.env` precisam ter o mesmo usuário e senha do Postgres.

Com o Docker Desktop aberto:

```powershell
pnpm db:up
```

Cria as tabelas no banco de desenvolvimento:

```powershell
pnpm db:migrate
```

Para conferir que está tudo certo (os testes da API usam o Postgres, então o Docker precisa estar aberto):

```powershell
pnpm check
```

Para rodar a API (recarrega sozinha ao salvar um arquivo):

```powershell
pnpm --filter @hub/api dev
```

Ela responde em `http://localhost:3000/health`.

Para criar o primeiro usuário admin do painel (a senha provisória aparece uma vez no terminal; troque no primeiro acesso):

```powershell
pnpm --filter @hub/api create-admin seu.usuario
```

Rode esse comando **à mão**, nunca num script ou pipeline que grave a saída: a senha provisória ficaria registrada.

Os passos do painel e do APK serão acrescentados aqui conforme cada parte existir.

## Banco de dados

- Mudou o schema em `apps/api/src/db/schema.ts`? Gere uma **nova** migration com `pnpm db:generate` e aplique com `pnpm db:migrate`. Nunca edite uma migration já aplicada.
- Os testes da API recriam o banco `hub_test` a cada execução (só apagam bancos cujo nome termina em `_test`).
- **Não use `drizzle-kit studio`:** a interface dele é carregada de um site externo (`local.drizzle.studio`), o que fere a regra de nenhum serviço de terceiro. Para olhar o banco, use `psql` dentro do container.

## Arquivos que não vão para o git

- `.env` e variantes com segredos (há um `.env.example` de referência ao lado de cada um).
- Chave de assinatura do APK (`*.keystore`, `*.jks`): guardar em local seguro fora do repositório e documentar aqui **onde** fica, não o conteúdo.
