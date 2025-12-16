start:
	rm -rf chroma/*
	docker compose -f docker-compose.yaml up --build

reset:
	docker compose -f docker-compose.yaml rm -v
	docker compose -f docker-compose.dev.yaml rm -v

dev:
	docker compose -f docker-compose.dev.yaml up --build	

# App development commands
app-dev:
	cd app && pnpm dev

app-build:
	cd app && pnpm build

app-test:
	cd app && pnpm test

app-typecheck:
	cd app && pnpm typecheck

app-install:
	cd app && pnpm install

# release:
# 	docker buildx build --push --platform linux/arm64/v8,linux/amd64 --tag ghcr.io/cerbos/demo-app-expenses:latest -f app/packages/server/Dockerfile app/

dumpdb:
	docker compose -f docker-compose.yaml start
	./dump_db.sh
	docker compose -f docker-compose.yaml stop
