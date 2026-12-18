# syntax=docker/dockerfile:1
# Imagem da API com o painel web embutido (servido em /painel).
# Montada a partir da raiz do repositório: veja infra/producao/README.md.

FROM node:24-bookworm-slim AS base
ENV PNPM_HOME=/pnpm \
    PATH=/pnpm:$PATH \
    CI=true
# pnpm na versão fixada em package.json ("packageManager").
RUN corepack enable
WORKDIR /app

# ───── Monta o painel (apps/admin/dist) ─────
FROM base AS painel
COPY . .
# O tsconfig do quiz herda o do Expo, que só existe quando o app do tablet é instalado
# (e ele não entra na imagem). Para o painel basta a base do repositório com JSX web.
RUN printf '%s\n' '{ "extends": "../../../tsconfig.base.json",' \
      '  "compilerOptions": { "jsx": "react-jsx", "lib": ["ES2023", "DOM"] },' \
      '  "include": ["src"] }' > packages/games/quiz/tsconfig.json
# strict-dep-builds=false: os scripts de build ignorados (esbuild) só geram aviso.
# Nenhum script é aprovado; o esbuild usa o binário pronto do pacote da plataforma.
RUN pnpm install --frozen-lockfile --config.strict-dep-builds=false \
      --filter "@hub/admin..." \
 && pnpm --filter @hub/admin build

# ───── Só as dependências de produção da API ─────
FROM base AS deps
COPY . .
RUN pnpm install --frozen-lockfile --prod --config.strict-dep-builds=false \
      --filter "@hub/api..."

# ───── Imagem final ─────
FROM node:24-bookworm-slim
ENV NODE_ENV=production \
    TZ=UTC \
    HOST=0.0.0.0 \
    PORT=3000 \
    ASSETS_DIR=/data/assets \
    ADMIN_DIR=/app/apps/admin/dist
WORKDIR /app
COPY --from=deps /app /app
COPY --from=painel /app/apps/admin/dist /app/apps/admin/dist
# Pasta das imagens (volume). Criada com o dono certo antes de virar volume.
RUN mkdir -p /data/assets && chown node:node /data/assets
USER node
WORKDIR /app/apps/api
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:3000/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
CMD ["node", "--import", "tsx", "src/server.ts"]
