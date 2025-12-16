# syntax=docker/dockerfile:1.6

# Build stage
FROM node:22-slim AS builder
RUN apt-get update && apt-get install -y zip curl openssl

# Set up workspace
WORKDIR /app

# Use Corepack to manage pnpm version (pnpm@10) and prefetch deps
RUN corepack enable && corepack prepare pnpm@10 --activate
COPY ./pnpm-lock.yaml ./pnpm-workspace.yaml ./
RUN --mount=type=cache,target=/root/.pnpm-store pnpm fetch

# Copy workspace files and install dependencies offline
COPY ./package*.json ./tsconfig.json ./
COPY ./packages ./packages
RUN --mount=type=cache,target=/root/.pnpm-store pnpm install --frozen-lockfile --offline

# Build shared package first, then server
RUN pnpm --filter shared build
RUN pnpm --filter server build
RUN cd packages/server && pnpm exec prisma generate

# Production stage
FROM node:22-slim AS production
ENV NODE_ENV=production
RUN apt-get update && apt-get install -y openssl && rm -rf /var/lib/apt/lists/*
RUN mkdir -p /app && chown -R node:node /app
WORKDIR /app

# Install pnpm in production stage
RUN npm install -g pnpm

# Copy workspace files
COPY --chown=node:node --from=builder /app/package*.json ./
COPY --chown=node:node --from=builder /app/pnpm-workspace.yaml ./
COPY --chown=node:node --from=builder /app/pnpm-lock.yaml ./

# Copy built artifacts and necessary files
COPY --chown=node:node --from=builder /app/node_modules ./node_modules
COPY --chown=node:node --from=builder /app/packages/server/node_modules ./packages/server/node_modules
COPY --chown=node:node --from=builder /app/packages/server/build ./packages/server/build
COPY --chown=node:node --from=builder /app/packages/server/prisma ./packages/server/prisma
COPY --chown=node:node --from=builder /app/packages/server/src/generated ./packages/server/build/generated
COPY --chown=node:node --from=builder /app/packages/server/package.json ./packages/server/package.json
COPY --chown=node:node --from=builder /app/packages/shared ./packages/shared

USER node
WORKDIR /app/packages/server


EXPOSE ${SERVER_PORT}

CMD ["pnpm", "start:prod"]

LABEL org.opencontainers.image.source=https://github.com/cerbos/cerbos-hub-demo
