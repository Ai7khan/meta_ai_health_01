# 0002. Postgres is the source of truth; DuckDB is dropped

Date: 2026-12-05 · Status: Accepted

## Context
The research report's build plan used DuckDB (or DuckDB-WASM) views as the semantic layer. Once a backend exists ([0001](0001-backend-required.md)), keeping analytics in the browser and also on the server would mean two schemas and two query paths.

## Decision
- **PostgreSQL 16 with TimescaleDB** (hypertable for `minute_metrics`, continuous aggregates, retention policies) **and pgvector** (episode and guideline embeddings) is the single source of truth.
- The **semantic layer** (metric registry + SQL views) lives in Postgres and is enforced with **row-level security** keyed on `app.user_id`.
- The client keeps only an **IndexedDB offline buffer** (outbox of unsent minute rows, the last 24 h for offline charts, calibration, settings).

## Consequences
- One query path for the agent, dashboards and evals.
- Agent SQL runs under a read-only role with RLS, so a prompt-injected query cannot read another user's rows.
- Offline mode shows local data only; the agent requires a connection.

## Alternatives considered
- **DuckDB-WASM on the client:** good for privacy, but no cross-device sync and no team aggregates, and HNSW support in WASM is unconfirmed.
- **Separate vector DB (Qdrant, Pinecone):** under a million vectors per tenant, pgvector is enough and avoids one more service.
