# syntax=docker/dockerfile:1.6

FROM node:22-alpine AS build
WORKDIR /app

# Use Corepack to manage pnpm version (pnpm@10)
RUN corepack enable && corepack prepare pnpm@10 --activate

ARG VITE_API_HOST VITE_CERBOS_HUB_WASM_BUNDLE_URL VITE_AUTHORITY VITE_HOST VITE_CLIENT_ID
ENV VITE_API_HOST=${VITE_API_HOST} \
  VITE_CERBOS_HUB_WASM_BUNDLE_URL=${VITE_CERBOS_HUB_WASM_BUNDLE_URL} \
  VITE_AUTHORITY=${VITE_AUTHORITY} \
  VITE_CLIENT_ID=${VITE_CLIENT_ID} \
  VITE_HOST=${VITE_HOST}

# Pre-fetch dependencies for better caching
COPY ./pnpm-lock.yaml ./pnpm-workspace.yaml ./
RUN --mount=type=cache,target=/root/.pnpm-store pnpm fetch

# Copy workspace files and install dependencies offline
COPY ./package*.json ./tsconfig.json ./
COPY ./packages ./packages
RUN --mount=type=cache,target=/root/.pnpm-store pnpm install --frozen-lockfile --offline

# Build shared package first, then client
RUN pnpm --filter shared build
RUN pnpm --filter client build

FROM nginx:1.29-alpine-slim
COPY ./packages/client/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/packages/client/build/client /var/www/html/
EXPOSE 3000
ENTRYPOINT ["nginx","-g","daemon off;"]
