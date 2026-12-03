# Contexto de build: pasta code/ (ver docker-compose.yml).

FROM node:25-alpine AS build
RUN corepack enable
WORKDIR /repo
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/worker/package.json apps/worker/
RUN pnpm install --frozen-lockfile --filter worker
COPY apps/worker apps/worker
RUN pnpm --filter worker build \
 && pnpm --filter worker deploy --prod /out

FROM node:25-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build --chown=node:node /out ./
USER node
EXPOSE 3002
CMD ["node", "dist/main.js"]
