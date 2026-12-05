#!/bin/bash
# Runs once, as superuser, when the pgdata volume is first created.
# Roles: see docs/data-model.md "Row-level security". Dev uses one password for all roles;
# staging/prod use separate secrets.
set -euo pipefail

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<-SQL
  CREATE ROLE desktwin_owner LOGIN PASSWORD '${POSTGRES_PASSWORD}';
  CREATE ROLE app_rw         LOGIN PASSWORD '${POSTGRES_PASSWORD}';
  CREATE ROLE worker_rw      LOGIN BYPASSRLS PASSWORD '${POSTGRES_PASSWORD}';
  CREATE ROLE agent_ro       LOGIN PASSWORD '${POSTGRES_PASSWORD}';
  ALTER ROLE agent_ro SET statement_timeout = '2s';  -- agent queries must be cheap

  ALTER DATABASE ${POSTGRES_DB} OWNER TO desktwin_owner;
  ALTER SCHEMA public OWNER TO desktwin_owner;

  -- Extensions need superuser; migrations only assert they exist.
  CREATE EXTENSION IF NOT EXISTS timescaledb;
  CREATE EXTENSION IF NOT EXISTS vector;
  CREATE EXTENSION IF NOT EXISTS citext;
  CREATE EXTENSION IF NOT EXISTS pgcrypto;
SQL
