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

- **pnpm com `nodeLinker: hoisted`** (em `pnpm-workspace.yaml`): `node_modules` em pastas comuns, sem links. Com os links padrão do pnpm, o build nativo do React Native no Windows (CMake/ninja) entra em loop ("build.ninja still dirty after 100 tries").
- **Limite de 260 caracteres do Windows:** bibliotecas nativas com código C++ próprio (ex.: `react-native-safe-area-context`) quebram o build com `ninja: error: mkdir(...): No such file or directory`, porque o caminho dos arquivos intermediários passa de 300 caracteres. Antes de adicionar uma biblioteca nativa, prefira as do Expo escritas só em Kotlin. Se uma com C++ for inevitável, é preciso ligar `LongPathsEnabled` no Windows e usar um CMake mais novo do SDK (decisão a registrar).

- **TypeScript 6.0** (não a 7): o `typescript-eslint` ainda não suporta o TypeScript 7. Reavaliar quando houver suporte.
- **ESLint 10**, Prettier 3, Turborepo 2, Vitest 5.
- **PostgreSQL 18** no ambiente local. Alinhar com a versão que a Prodest oferecer no servidor (pendência).
- **Expo SDK 58** (React Native 0.88), ver ADR 0009. Os tablets rodam a versão mais recente do Android.
- O pnpm 12 recusa versões de pacotes publicadas há pouco tempo (proteção contra ataques à cadeia de dependências). **Não** adicione exceções em `minimumReleaseAgeExclude`; se uma versão nova for barrada, use a anterior.

## Subir tudo de uma vez (dia a dia)

```powershell
pnpm dev
```

Na raiz do repositório. Faz, em ordem:

1. Abre o Docker Desktop, se estiver fechado, e espera ele responder.
2. Sobe o Postgres e espera ficar pronto.
3. Aplica as migrations pendentes.
4. Se houver tablet no cabo USB, liga o túnel do adb (`adb reverse tcp:3000`): no tablet, a API fica em `http://localhost:3000`.
5. Liga a API (recarrega sozinha ao salvar um arquivo) e o painel (`http://localhost:5173/painel/`), com a saída dos dois no mesmo terminal, marcada com `[api]` e `[painel]`.

**Ctrl+C** desliga a API e o painel. O Postgres continua ligado; `pnpm db:down` desliga. Se a porta 3000 ou 5173 já estiver em uso (API ou painel abertos em outro terminal), o comando avisa e não sobe nada.

O APK continua sendo gerado à parte (ver "Gerar o APK do tablet").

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

Se alguém esqueceu a senha (inclusive o único admin), redefina no terminal do servidor. Gera uma senha provisória nova, mostrada uma vez, encerra as sessões abertas do usuário e fica na auditoria (mesmo cuidado: rodar à mão):

```powershell
pnpm --filter @hub/api reset-password seu.usuario
```

### Gerar um código de registro de tablet pelo terminal

Enquanto o painel não existe (ou se ele estiver fora do ar), um admin gera o código assim (vale 24 h, uma vez, e fica na auditoria):

```powershell
pnpm --filter @hub/api registration-code seu.usuario "Tablet 01 - Recepção"
```

Para testar com o tablet ligado no USB e a API rodando neste computador, use `adb reverse tcp:3000 tcp:3000` e, na tela de registro do tablet, o endereço `http://localhost:3000`.

### Jogos de exemplo (só desenvolvimento)

Para ver o hub do tablet sem o painel, cadastre 5 jogos de exemplo (4 quizzes ativos com 10 perguntas cada e 1 bloqueado, com capas) em nome de um admin. Rodar de novo não duplica; `--atualizar` republica os jogos e troca as perguntas (as antigas são arquivadas). As perguntas ficam em `apps/api/src/scripts/sample-games/questions.ts`:

```powershell
pnpm --filter @hub/api sample-games seu.usuario
```

As imagens vão para `apps/api/data/assets` (fora do git). A API precisa ser reiniciada depois de mudar o código: ela não recarrega sozinha.

### Painel web

Com a API ligada (ou tudo junto com `pnpm dev`, acima):

- **Desenvolvimento:** `pnpm --filter @hub/admin dev` e abrir `http://localhost:5173/painel/`. O Vite recarrega a cada mudança e repassa `/auth`, `/admin`, `/assets` e `/health` para a API na porta 3000.
- **Como fica no servidor:** `pnpm --filter @hub/admin build` e abrir `http://localhost:3000/painel/`, servido pela própria API (pasta `apps/admin/dist`, ou `ADMIN_DIR`). A API lê a pasta ao iniciar: depois de um build novo, reinicie a API.

### Gerar o APK do tablet

Num terminal **comum** (fora do Claude Code: o isolamento dele bloqueia a conexão local que o Gradle usa), na raiz do repositório:

```powershell
pnpm --filter @hub/tablet apk
```

O script faz o `expo prebuild` (recria `apps/tablet/android/`, que não vai para o git) e o build do Gradle. O APK sai em `apps/tablet/dist/hub-procon-es-<versão>.apk`. A primeira vez leva uns 10 minutos (o Gradle baixa as bibliotecas do Android do Maven Central e do repositório do Google). Para gravar a saída, use `*> apps\tablet\build.log`, **nunca** um arquivo dentro de `android/` (o prebuild apaga essa pasta).

Instalar no tablet ligado no USB (depuração USB ativa):

```powershell
adb install -r apps\tablet\dist\hub-procon-es-0.1.0.apk
```

Por enquanto o APK é assinado com a chave de depuração do Android. A chave definitiva (keystore, fora do git) entra antes de instalar nos tablets do público.

Os passos do painel serão acrescentados aqui quando ele existir.

## Banco de dados

- Mudou o schema em `apps/api/src/db/schema.ts`? Gere uma **nova** migration com `pnpm db:generate` e aplique com `pnpm db:migrate`. Nunca edite uma migration já aplicada.
- Os testes da API recriam o banco `hub_test` a cada execução (só apagam bancos cujo nome termina em `_test`).
- **Telemetria do Expo:** os scripts do tablet já desligam (`EXPO_NO_TELEMETRY=1`, `expo start --offline`). Se rodar `expo` à mão, defina `EXPO_NO_TELEMETRY=1` antes. Nunca usar o app Expo Go (é da Expo e fala com os servidores deles).
- **Não use `drizzle-kit studio`:** a interface dele é carregada de um site externo (`local.drizzle.studio`), o que fere a regra de nenhum serviço de terceiro. Para olhar o banco, use `psql` dentro do container.

## Arquivos que não vão para o git

- `.env` e variantes com segredos (há um `.env.example` de referência ao lado de cada um).
- Chave de assinatura do APK (`*.keystore`, `*.jks`): guardar em local seguro fora do repositório e documentar aqui **onde** fica, não o conteúdo.

### Preparar um tablet para o quiosque

Uma vez por tablet, nas configurações do Android (os nomes podem mudar um pouco por fabricante):

1. **Senha de bloqueio de tela:** Configurações > Segurança > Bloqueio de tela > PIN ou senha. Sem isso, qualquer pessoa sai da fixação com um gesto do sistema.
2. **Fixação de app:** Configurações > Segurança e privacidade > Mais configurações de segurança > Fixação de app: ligar, e ligar também "Pedir PIN antes de liberar".
3. Abrir o Hub Procon-ES e registrar o tablet. Quando o Android perguntar se quer fixar o app, tocar em **Fixar**. Ele pergunta de novo sempre que o app volta a abrir sem estar fixado (por exemplo, depois de reiniciar o tablet).

Para a equipe sair do app: tocar 5 vezes seguidas na marca "PROCON-ES" no alto do hub e digitar o PIN do quiosque definido no registro. O app entra em modo manutenção e fica livre para sair pelo botão Início do Android; volta a fixar pelo botão "Voltar ao modo quiosque" ou sozinho após 2 minutos sem toque no app.

### Trocar o endereço da API

No modo manutenção, o botão "Trocar endereço da API" abre uma janela com o endereço atual. O tablet primeiro confere, sem o token, se o endereço é a API do Hub (`GET /health`); depois testa com o token (`GET /devices/me`) e só salva se aquele servidor reconhece este tablet. O registro, as pontuações na fila e o ranking local continuam.

- **Mesmo banco, IP ou porta diferentes** (servidor mudou de lugar): use essa opção.
- **Servidor novo com banco novo** (por exemplo, sair do PC de desenvolvimento para a Prodest): o servidor não conhece o token. Gere um código em Tablets, no painel do servidor novo, e no modo manutenção use **"Registrar em outro servidor"**: endereço novo e código. O PIN continua o mesmo. O tablet troca os jogos e o ranking local pelos do servidor novo; se houver pontuações ainda não enviadas ao servidor atual, a janela mostra quantas e o botão vira "Descartar e registrar". O tablet guarda o registro de cada servidor por onde passou (no armazenamento seguro): na mesma janela aparece **"Voltar para um servidor já usado"**, que volta sem código, depois de conferir com o servidor que o registro ainda vale. Se o tablet foi desativado lá ou o banco foi refeito, ele esquece aquele servidor e pede código novo. Tablet que não vai mais usar um servidor: desative-o no painel dele.
  Último recurso (por exemplo, esqueceu o PIN): Configurações > Apps > Hub Procon-ES > Armazenamento > Limpar dados, e registrar do zero.
- Melhor ainda: pedir à Prodest um nome na rede interna (ex.: `hub-api.<dominio-interno>`) em vez de IP. Aí uma mudança de IP é só no DNS e os tablets nem percebem.
