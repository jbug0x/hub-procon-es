# Ambiente de desenvolvimento

O desenvolvimento acontece em várias máquinas Windows. Este guia é o checklist para preparar uma máquina nova.

> Versões exatas serão fixadas quando o monorepo for criado (`package.json` → `engines` e `packageManager`). Atualize esta página junto.

## Ferramentas

| Ferramenta | Para quê | Observação |
|---|---|---|
| Git | Versionamento | |
| Node.js LTS | Tudo | Fixar versão no `.nvmrc` |
| pnpm (via Corepack) | Gerenciador de pacotes | `corepack enable` |
| Docker Desktop | Postgres e API locais | |
| JDK 17 | Build do APK | Ex.: Eclipse Temurin 17 |
| Android SDK + platform-tools | Build do APK e `adb` | Pelo Android Studio ou só command-line tools |

Variáveis de ambiente necessárias para o build Android: `JAVA_HOME` e `ANDROID_HOME`.

## Primeira vez numa máquina

```powershell
git clone https://github.com/jbug0x/hub-procon-es.git
```

Os passos seguintes (instalar dependências, subir o banco, rodar migrations, gerar APK) serão documentados aqui quando o monorepo existir.

## Arquivos que não vão para o git

- `.env` e variantes com segredos (há um `.env.example` de referência em cada app).
- Chave de assinatura do APK (`*.keystore`, `*.jks`): guardar em local seguro fora do repositório e documentar aqui **onde** fica, não o conteúdo.
