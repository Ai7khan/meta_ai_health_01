# Security, privacy and compliance

Not legal advice. Items marked **(counsel)** need review by a lawyer before the pilot.

Related: [ADR 0003](adr/0003-on-device-physical-only-sensing.md) (physical-only sensing) · [data-model.md](data-model.md) (retention, RLS) · [api.md](api.md) (auth, consent enforcement).

---

## 1. Data inventory and flow

| Data | Where created | Leaves device? | Stored | Classification |
|---|---|---|---|---|
| Video frames, images | Browser | **Never** | Never | — |
| Face/pose landmarks, blendshapes | Worker | **Never** | Never (memory only) | Biometric |
| Per-frame RGB trace | Worker | **Never** | Never (memory only) | Biometric / health |
| Posture, blink, presence per minute | Worker | Yes, with `sensing_physical` consent | `minute_metrics`, 90 days | Personal data |
| Pulse estimate per minute | Worker | Yes, only with `sensing_health` consent | `minute_metrics`, 90 days | **Health data (special category)** |
| Calendar busy blocks (no titles) | Backend from provider | n/a | `calendar_busy_blocks`, 30 days | Personal data |
| Calendar OAuth tokens | Backend | n/a | Envelope-encrypted | Secret |
| Check-ins (incl. self-reported stress) | User | Yes | `checkins`, life of account | Health data (self-reported) |
| Agent conversations | User + backend | To LLM provider with ZDR | 30 days | Personal / health-adjacent |
| Team aggregates | Backend | To org admins | Materialized view | Anonymous if k ≥ 5 |

```mermaid
flowchart LR
  subgraph Device["User's device (trust boundary 1)"]
    CAM[Camera] --> CV[CV + rPPG worker] --> AGG[Minute aggregates]
  end
  AGG -->|TLS 1.3, consent-gated| API
  subgraph Cloud["DeskTwin backend (trust boundary 2)"]
    API --> PG[(Postgres, RLS, encrypted)]
    API --> RD[(Redis, ephemeral)]
  end
  API -->|ZDR, de-identified| LLM[OpenRouter providers]
  API -->|OAuth| CAL[Calendar provider]
  PG -->|k ≥ 5 only| ADM[Org admin]
```

## 2. Regulatory position

### EU AI Act
- **Art. 5(1)(f)** prohibits emotion recognition from biometric data in the workplace and education. The Commission's guidelines exclude physical states (e.g. fatigue) from "emotions", and state that the medical/safety exception does not cover general wellbeing monitoring such as stress or burnout detection. Home offices count as workplaces. Consent is not an exception.
- **Our position:** the system infers **no emotions or mental states**. It measures posture, blinks, presence and a pulse estimate, and labels them as physical signals. Enforced by [ADR 0003](adr/0003-on-device-physical-only-sensing.md), the grounding check's banned-term scan, and CI string checks.
- Risk classification of the remaining system **(counsel)**: likely not high-risk (no employment decisions; employers never see individual data). Transparency: users are told they interact with an AI system (agent, nudges).

### KVKK (Turkey, Law 6698 as amended by Law 7499, in force 1 June 2024)
- Health and biometric data are special-category; the main lawful basis is **explicit consent** (açık rıza), separate from the general privacy notice.
- Required: privacy notice (aydınlatma metni), explicit consent per purpose, VERBİS registration check **(counsel)**, data processing inventory, deletion/destruction policy (matches §5), data subject request handling (≤ 30 days).
- **Cross-border transfer:** sending personal data to LLM providers or cloud regions outside Turkey falls under the amended Art. 9 transfer rules (adequacy, appropriate safeguards such as standard contracts notified to the Authority, or limited occasional-transfer exceptions) **(counsel)**. Mitigations: de-identify before LLM calls; host the database in Turkey or use notified standard contracts.

### GDPR (EU users)
- Art. 9(2)(a) explicit consent for health data; Art. 35 DPIA required (systematic monitoring + special-category data) (summary in §7).
- Employee consent is rarely "freely given" when the employer is the controller, so the **user is the account owner and DeskTwin is the controller for individual data**; the employer receives only anonymous aggregates. **(counsel)**: confirm the controller/processor split in B2B contracts.

### Medical devices (EU MDR, Turkish ÜTS rules)
- Intended purpose decides device status (MDCG 2019-11). We make **wellness claims only**: "posture awareness", "eye-break reminders", "pulse estimate (not medical)". No diagnosis, treatment, or monitoring of disease. Marketing and UI copy reviewed against this **(counsel)**.

### Workplace monitoring
- Individual data is never visible to employers, and there is no endpoint that could return it. Org dashboards show only k ≥ 5 aggregates of posture-in-range and break adherence; pulse is never aggregated for orgs.
- **Open decision (PRD Q1):** whether OSGB physicians may see individual summaries under a separate explicit consent.

## 3. Threat model (STRIDE)

| Threat | Example | Mitigation |
|---|---|---|
| **Spoofing** | Stolen access token | 15-min JWT (EdDSA), rotating refresh with reuse detection, `SameSite=Strict` cookie, OIDC login only |
| **Tampering** | Forged minute rows or nudge responses | Auth on every write, schema validation and range checks, idempotency keys, per-device rate limits |
| **Repudiation** | "I never consented" | Append-only `consents` with text version; `audit_log` for consent, export, delete, org reads |
| **Information disclosure** | Cross-tenant data leak via agent SQL / prompt injection | RLS on all user tables with `app.user_id`; agent tools are parameterized; `run_sql` uses role `agent_ro` (SELECT on `v_*` only, 2 s timeout); tool results never include other users' rows |
| | LLM provider retains data | `provider.zdr = true`, `data_collection: deny`; de-identified payloads; no names or emails in prompts |
| | Small-group re-identification in team view | k ≥ 5 (configurable upward only); no pulse; no free filters; minimum date range 7 days |
| | Calendar content exposure | Only busy intervals and an attendees flag stored; titles never fetched beyond the API response, never stored or logged |
| **Denial of service** | Flood of LLM calls draining budget | Per-user `llm` rate limit fails closed; daily budget; global spend alert |
| **Elevation of privilege** | Member calls org endpoints | Role checks server-side; org endpoints audited; no admin role can read individual rows |
| **Prompt injection** | Malicious text in a calendar title or user message steering tools | Calendar titles never reach the model; tools only read the caller's own data; writes need user confirmation (`agent_actions`); system prompt + output schema + grounding check |

## 4. Security controls

### Authentication and sessions
OIDC (Google, Microsoft) with PKCE; no passwords stored. Access JWT 15 min; refresh 30 days rotating, family revocation on reuse; logout revokes. SSE uses single-use 60-s tickets.

### Encryption {#encryption}
- In transit: TLS 1.3, HSTS.
- At rest: disk/volume encryption for Postgres and backups.
- **Envelope encryption** for calendar tokens: per-record data key (AES-256-GCM), wrapped by a KMS key; `key_id` stored for rotation. Demo: a local Fernet key from env (documented as demo-only).
- [Target] Column-level encryption for `pulse_bpm` with pgcrypto or application-side, if counsel requires it beyond disk encryption.

### Application security
- Input validation with Pydantic; parameterized SQL only; CSP (`default-src 'self'`, MediaPipe WASM/model hosts allowed explicitly or self-hosted), `X-Content-Type-Options`, `Referrer-Policy: no-referrer`, `Permissions-Policy: camera=(self)`.
- CORS allow-list of the app origin only.
- Secrets only in env / secret manager; `.env` git-ignored; `gitleaks` in CI.
- Dependencies: Dependabot/Renovate, `pip-audit`, `pnpm audit`, container image scanning (Trivy).
- Logs: no prompts, no metric values, no emails; user ids hashed in traces; Sentry PII scrubbing.

### Data residency {#data-residency}
Production database and backups in a Turkey region for Turkish tenants, or an EU region with KVKK transfer safeguards **(counsel)**. LLM calls send de-identified, minimal context.

## 5. Retention and data subject rights
See [data-model.md §6](data-model.md#6-retention-and-deletion). Access/export: `POST /me/export`. Erasure: `DELETE /me` (≤ 30 days). Rectification: profile edits; metrics are machine-generated and deletable. Objection/withdrawal: revoke consent per purpose at any time.

## 6. Incident response
1. Detect (alerts, reports to security@ address in [SECURITY.md](../SECURITY.md)).
2. Triage within 24 h; contain (rotate keys, revoke tokens).
3. KVKK: notify the Authority **within 72 hours** of learning of a breach and affected users as soon as possible; GDPR Art. 33/34 similarly **(counsel)**.
4. Post-mortem within 5 working days; track actions.

## 7. DPIA summary (draft)
| Item | Assessment |
|---|---|
| Processing | Continuous camera analysis on device; upload of minute-level physical metrics and optional pulse estimate; LLM processing of de-identified metrics |
| Necessity | Minute aggregates are the minimum needed for history, personalization and agent answers; video is never needed off device |
| Risks | Re-identification; function creep into employee monitoring; inaccurate pulse estimates causing worry; LLM hallucination |
| Measures | On-device CV; consent per purpose; pulse opt-in; k-anonymity; no employer access to individuals; physical-only labels; grounding check; wellness disclaimers; retention limits |
| Residual risk | Low–medium; review before pilot **(counsel)** |

## 8. Pre-pilot security checklist
1. RLS policies tested by automated cross-tenant tests
2. Agent `agent_ro` role verified (no INSERT/UPDATE/DELETE, only `v_*`)
3. KMS envelope encryption for tokens in staging/prod
4. ZDR verified for every model in use (`/endpoints/zdr`)
5. Banned-term CI check green
6. Rate limits and LLM budget alerts active
7. Backups + restore drill done
8. Privacy notice, consent texts, DPIA signed off **(counsel)**
9. Pen test or at least OWASP ZAP baseline scan
10. Incident contact and runbook published
