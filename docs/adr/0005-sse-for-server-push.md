# 0005. SSE for server push, REST for client requests

Date: 2026-12-05 · Status: Accepted

## Context
The server must push nudges, insights and agent stream tokens to every open device. The client sends minute batches every 60 s and occasional user actions; it has no high-frequency upstream traffic, because sensing is local.

## Decision
- **Server → client:** Server-Sent Events (`GET /api/v1/events`, and `text/event-stream` responses for agent messages).
- **Client → server:** plain REST with idempotency keys.
- Fan-out across API replicas uses Redis pub/sub channel `user:{user_id}:events`.

## Consequences
- Works through standard HTTP proxies and load balancers, reconnects automatically with `Last-Event-ID`, and needs no sticky sessions.
- If two-way low-latency messaging is ever needed (for example live coaching), revisit with WebSocket.

## Alternatives considered
- **WebSocket:** two-way, but more connection-state handling for no current need.
- **Polling:** simple, but wasteful and adds nudge latency.
