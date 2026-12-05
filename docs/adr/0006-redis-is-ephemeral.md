# 0006. Redis holds only ephemeral state

Date: 2026-12-05 · Status: Accepted

## Context
Redis is useful for queues, rate limits, locks, caching and pub/sub. If durable user data lived only in Redis, a restart or eviction would lose it.

## Decision
Redis 7 is used for exactly these jobs (keyspace in [data-model.md](../data-model.md#redis-keyspace)):

1. Arq job queue (nudge outcomes, captions/embeddings, nightly insights, exports, calendar sync)
2. Per-user and per-IP rate limiting
3. Pub/sub fan-out of events to all open devices across API replicas
4. Idempotency-key responses (24 h)
5. Short-TTL caches (metric queries 60 s, bandit posteriors 1 h)
6. Locks and cooldowns for nudge decisions

**Everything durable (bandit state, calendar tokens, nudges, metrics) is in Postgres.** Redis caches it at most.

## Consequences
- Losing Redis degrades the service (no push, no rate limits, jobs delayed) but loses no user data. Scheduled jobs are re-enqueued by the cron scheduler on restart; ingestion writes go straight to Postgres.
- `maxmemory-policy allkeys-lru` is safe except for the Arq queue, so production runs the queue on a separate Redis database or instance with `noeviction`.
