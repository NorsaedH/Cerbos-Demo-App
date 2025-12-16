#/usr/bin/env bash

set -e

set -o allexport
source .env
set +o allexport

export PGHOST=localhost
export PGPORT=${KC_DB_URL_PORT}
export PGDATABASE=${KC_DB_URL_DATABASE}
export PGUSER=${KC_DB_USERNAME}
export PGPASSWORD=${KC_DB_PASSWORD}

pg_dump --schema-only --file ./keycloak/db/init/01-dump-schema-only.sql
pg_dump --data-only --file ./keycloak/db/init/02-dump-data-only.sql


export PGPORT=${SERVER_POSTGRES_LOCAL_PORT}
export PGDATABASE=${SERVER_POSTGRES_DB}
export PGUSER=${SERVER_POSTGRES_USER}
export PGPASSWORD=${SERVER_POSTGRES_PASSWORD}

pg_dump --schema-only --file ./db/init/01-dump-schema-only.sql
pg_dump --data-only --file ./db/init/02-dump-data-only.sql
