# Ambiente de desenvolvimento

O desenvolvimento acontece em várias máquinas Windows. Este guia é o checklist para preparar uma máquina nova.

## Ferramentas

| Ferramenta                   | Versão                                 | Para quê               | Observação                                                  |
| ---------------------------- | -------------------------------------- | ---------------------- | ----------------------------------------------------------- |
| Git                          | qualquer recente                       | Versionamento          |                                                             |
| Node.js                      | **24 LTS** (`.nvmrc`)                  | Tudo                   | `engines` aceita só a 24.x                                  |
| pnpm                         | **12.29.0** (fixo em `packageManager`) | Gerenciador de pacotes | Qualquer pnpm 12 instalado troca sozinho para a versão fixa |
| Docker Desktop               | recente                                | Postgres local         | Precisa estar **aberto** para `pnpm db:up`                  |
| Android Studio               | 2026.2.3 (ou mais novo)                | Build do APK, emulador | Traz o Java (JBR) usado no build; não instale outro JDK     |
| Android SDK + platform-tools | plataforma 37, build-tools 36          | Build do APK e `adb`   | Instalados pelo assistente do Android Studio                |

Variáveis de ambiente necessárias para o build Android: `JAVA_HOME` e `ANDROID_HOME`.

### Preparar o Android (uma vez por máquina)

1. Instale o Android Studio (aceite a licença do Android SDK quando pedir):

   ```powershell
   winget install --id Google.AndroidStudio --exact --accept-package-agreements
   ```

   O instalador ignora o `--location` do winget e vai para `C:\Program Files\Android\Android Studio`. Para outra pasta, use `--interactive` e escolha na tela.

2. Abra o Android Studio e siga o assistente: instalação **Custom**, **Android SDK Location** `D:\Android\Sdk` (nesta máquina; o SDK cresce com o tempo, por isso fora do C:). Recuse o envio de estatísticas ao Google.
3. Configure as variáveis do seu usuário e abra um terminal novo:

   ```powershell
   [Environment]::SetEnvironmentVariable("JAVA_HOME", "C:\Program Files\Android\Android Studio\jbr", "User")
   [Environment]::SetEnvironmentVariable("ANDROID_HOME", "D:\Android\Sdk", "User")
   [Environment]::SetEnvironmentVariable("Path", [Environment]::GetEnvironmentVariable("Path", "User") + ";D:\Android\Sdk\platform-tools", "User")
   ```

4. Confira com `adb version`. Para instalar no tablet pelo cabo: no tablet, Configurações → Sobre o tablet → toque 7 vezes em "Número da versão"; depois ligue **Depuração USB**, conecte e aceite a pergunta de confiança. `adb devices` deve listar o aparelho.

### Versões fixadas e por quê

- **TypeScript 6.0** (não a 7): o `typescript-eslint` ainda não suporta o TypeScript 7. Reavaliar quando houver suporte.
- **ESLint 10**, Prettier 3, Turborepo 2, Vitest 5.
- **PostgreSQL 18** no ambiente local. Alinhar com a versão que a Prodest oferecer no servidor (pendência).
- **Expo SDK 58** (React Native 0.89), ver ADR 0009. Os tablets rodam a versão mais recente do Android.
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
