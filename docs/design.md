# Design: how the client, frontend and backend interact

This doc describes runtime interaction (sequence diagrams, state machines) and the user experience (screens, flows, UI rules). Endpoint names match [api.md](api.md); tables and Redis keys match [data-model.md](data-model.md).

Terms:
- **Client** = the browser tab: React SPA (main thread) + Sensing Worker + IndexedDB.
- **Backend** = API service, Arq worker, Postgres, Redis.
- **Providers** = OpenRouter, Google Calendar / Microsoft Graph.

---

## 1. Responsibilities at a glance

| Concern | Client | Backend |
|---|---|---|
| Camera, CV, rPPG | ✅ all of it (worker) | ❌ never sees frames |
| Real-time triggers (seconds) | ✅ detects | decides whether to deliver |
| Nudge choice and wording | shows it | ✅ receptivity rules, bandit, LLM phrasing |
| History and analytics | 24 h offline cache | ✅ system of record, semantic layer |
| LLM calls | ❌ (no keys in browser) | ✅ via OpenRouter |
| Calendar tokens | ❌ | ✅ encrypted |
| Consent | UI | ✅ enforced on every write |

---

## 2. Onboarding and consent

```mermaid
sequenceDiagram
  actor U as User
  participant SPA
  participant API
  participant G as Google OIDC
  U->>SPA: Open app
  SPA->>API: GET /auth/google/login
  API-->>SPA: 302 → Google (state, PKCE in dt:oauth:state)
  SPA->>G: consent screen
  G-->>API: GET /auth/google/callback?code
  API->>API: upsert users, issue tokens
  API-->>SPA: 302 /app + refresh cookie
  SPA->>API: POST /auth/refresh → access_token
  SPA->>U: Consent screen (5 toggles, plain language)
  U->>SPA: grant sensing_physical, llm_processing (pulse optional)
  SPA->>API: PUT /consents/{purpose} ×N
  SPA->>U: Camera permission prompt (browser)
  SPA->>API: POST /devices
  SPA->>U: Calibration
```

Consent screen rules:
- One toggle per purpose (`sensing_physical`, `sensing_health`, `calendar`, `llm_processing`, `team_aggregates`), each with a one-line "what leaves your device".
- `sensing_health` (pulse) is **off by default**. Sensing works without it.
- "No video or images ever leave this device" is shown above all toggles.
- Revoking any toggle later takes effect immediately (`consent.changed` event to all devices).

## 3. Calibration

```mermaid
sequenceDiagram
  actor U as User
  participant SPA
  participant W as Sensing Worker
  participant API
  SPA->>W: start(source=camera)
  W-->>SPA: status: face_found, yaw ok
  SPA->>U: "Sit the way you want to sit" 3-2-1
  W->>W: collect 5–10 s, check stability
  W-->>SPA: baseline {head_pitch_deg, face_scale, ...}
  SPA->>U: "Blink 3 times" (detector check)
  SPA->>API: POST /calibrations
  API-->>SPA: Calibration{id}
  SPA->>W: setCalibration(id, baseline)
  SPA->>U: Dashboard (live)
```

## 4. Sensing → ingest (every minute)

```mermaid
sequenceDiagram
  participant W as Sensing Worker
  participant SPA
  participant IDB as IndexedDB
  participant API
  participant PG as Postgres
  participant RQ as Arq (Redis)
  loop every second
    W->>W: per-second features
  end
  W->>SPA: MinuteMetric (once per minute)
  SPA->>IDB: outbox.put(row) + localMinutes.put(row)
  SPA->>API: POST /telemetry/minutes (batch, Idempotency-Key)
  API->>API: validate, consent check (pulse fields)
  API->>PG: INSERT ... ON CONFLICT DO NOTHING
  API->>RQ: enqueue episodes.detect (debounced)
  API-->>SPA: 202 {accepted, duplicates}
  SPA->>IDB: outbox.delete(acked rows)
```

Offline: rows accumulate in `outbox` (max 7 days); the SPA retries with exponential backoff (5 s → 5 min) and flushes in batches of 120 when back online.

## 5. Nudge loop {#nudge-loop}

```mermaid
sequenceDiagram
  participant W as Sensing Worker
  participant SPA
  participant API
  participant R as Redis
  participant PG as Postgres
  participant OR as OpenRouter (Ember)
  participant RQ as Arq worker
  W->>SPA: trigger posture_drift (severity 0.55)
  SPA->>API: POST /nudges/evaluate
  API->>R: SET dt:nudge:lock:{user_id} NX EX 30
  alt lock held
    API-->>SPA: suppress (locked)
  end
  API->>PG: in_meeting? (calendar_busy_blocks)
  API->>R: cooldown / daily cap / dismiss streak
  alt not receptive
    API->>PG: INSERT nudges(status=suppressed, reason)
    API-->>SPA: suppress {reason, retry_after_s}
  else receptive
    API->>R: bandit posteriors (cache) / PG bandit_arms
    API->>API: Thompson sample (15% control 'none')
    alt arm = none
      API->>PG: INSERT nudges(arm=none, status=suppressed, reason=control_arm)
      API-->>SPA: suppress (control_arm)
    else arm chosen
      API->>PG: search guideline for arm
      API->>OR: phrase(approved_instruction, why, lang) strict JSON, 3 s timeout
      OR-->>API: {message, guideline_id}
      API->>PG: INSERT nudges(status=delivered, propensity, message)
      API->>R: SET cooldown, INCR daily, PUBLISH user:{user_id}:events nudge.delivered
      API-->>SPA: deliver {nudge}
    end
    API->>RQ: enqueue nudges.compute_outcome (defer 6 min)
  end
  SPA->>SPA: show nudge card (+ other devices get SSE and dedupe by id)
  SPA->>API: POST /nudges/{id}/response {accepted}
  RQ->>PG: read minute_metrics −3..+5 min, compute reward
  RQ->>PG: UPDATE nudges(reward), UPDATE bandit_arms(α, β)
  RQ->>R: DEL dt:cache:bandit:{user_id}:{trigger}
```

### Nudge lifecycle (state machine)

```mermaid
stateDiagram-v2
  [*] --> suppressed: not receptive / control arm / locked
  [*] --> delivered
  delivered --> accepted: user taps "Doing it"
  delivered --> dismissed: user taps "Not now"
  delivered --> snoozed: "Remind me in 10 min"
  delivered --> expired: 10 min, no response
  accepted --> [*]
  dismissed --> [*]
  snoozed --> [*]
  expired --> [*]
  suppressed --> [*]
```

Every terminal state (including `suppressed` with `control_arm`) still gets an outcome computed, because control-arm outcomes are the comparison baseline.

## 6. Agent conversation

```mermaid
sequenceDiagram
  actor U as User
  participant SPA
  participant API
  participant GL as OpenRouter (Ember router)
  participant SOL as OpenRouter (Sol)
  participant PG as Postgres
  U->>SPA: "Why was my afternoon rough? Fix tomorrow."
  SPA->>API: POST /agent/conversations/{id}/messages (SSE response)
  API->>GL: route (strict RouteDecision)
  GL-->>API: {route: data, needs_calendar: true}
  API-->>SPA: event: route
  loop ≤ 6 steps
    API->>SOL: messages + tools
    SOL-->>API: tool_call get_metric(...)
    API-->>SPA: event: tool_call
    API->>PG: SQL over v_* (RLS) → tool_query_log
    API-->>SPA: event: tool_result
  end
  SOL-->>API: tool_call find_free_slots, propose_break
  API->>PG: INSERT agent_actions(status=proposed)
  API-->>SPA: event: action.proposed
  SOL-->>API: AgentAnswer JSON
  API->>API: grounding check (numbers, citations, banned terms)
  API-->>SPA: event: answer, event: done
  SPA->>U: answer with claim chips, citations, "Book 13:30 break?" button
  U->>SPA: Confirm
  SPA->>API: POST /agent/actions/{id}/confirm (Idempotency-Key)
  API->>API: calendar adapter create event
  API-->>SPA: {status: executed}
```

The UI shows the tool trace in a collapsible "How I got this" panel: tool names, row counts and query ids. Each claim chip highlights the query it came from. This is the visible proof the jury scores ("structured output, retrieval, tool calling").

## 7. Calendar connect and sync

```mermaid
sequenceDiagram
  participant SPA
  participant API
  participant P as Google / Microsoft
  participant RQ as Arq worker
  SPA->>API: GET /calendar/google/connect
  API-->>SPA: 302 → provider (scopes: freebusy read, events write)
  P-->>API: callback with code
  API->>P: exchange code → tokens
  API->>API: envelope-encrypt tokens → calendar_connections
  API->>RQ: enqueue calendar.sync
  RQ->>P: freeBusy / events (time range today..+7d)
  RQ->>RQ: keep only start, end, has_attendees; hash event id
  RQ-->>API: upsert calendar_busy_blocks
  SPA->>API: GET /calendar/busy?date=today → busyCache (IndexedDB)
```

Demo: Google only, plus a `mock` adapter reading a seeded ICS file if OAuth fails on venue Wi-Fi.

## 8. Server events and reconnection

- On load the SPA opens `EventSource('/api/v1/events')` with a single-use `?ticket=` from `POST /auth/sse-ticket` (EventSource cannot set an `Authorization` header).
- The API subscribes to `user:{user_id}:events` and also reads `dt:events:{user_id}` from `Last-Event-ID` for missed events.
- If SSE fails 3 times, the SPA falls back to polling `GET /nudges?from=` every 60 s.
- Multi-device: each nudge has an id; the SPA dedupes and dismisses the card on other devices when one responds.

## 9. Team view (org admin / OSGB)

```mermaid
sequenceDiagram
  actor A as Org admin
  participant SPA
  participant API
  participant PG as Postgres
  A->>SPA: Team dashboard
  SPA->>API: GET /orgs/{org_id}/aggregates?from&to
  API->>API: role check (admin | ohs_provider), audit_log
  API->>PG: SELECT team_daily_aggregates WHERE n_users >= k
  API-->>SPA: cells (posture_ok_pct, break_adherence) — no pulse, no individuals
```

## 10. Privacy rights flows
- **Export:** `POST /me/export` → Arq builds a ZIP of all rows as JSON → `GET /jobs/{job_id}` returns a 15-minute signed URL.
- **Delete:** `DELETE /me` → soft delete, revoke tokens and calendar grants immediately → hard-delete job within 30 days → audit entry (without personal data).
- **Revoke pulse consent:** the API stops accepting `pulse_*` values and nulls stored `pulse_bpm` for the user (batch job).

---

## 11. Sensing state machine (client)

```mermaid
stateDiagram-v2
  [*] --> idle
  idle --> requesting_camera: Start
  requesting_camera --> denied: permission refused
  requesting_camera --> loading_models: granted
  loading_models --> needs_calibration: no calibration for device
  loading_models --> sensing: calibration found
  needs_calibration --> calibrating
  calibrating --> sensing: baseline OK
  calibrating --> needs_calibration: unstable / no face
  sensing --> paused: user pauses / in a video call (optional)
  paused --> sensing: resume
  sensing --> needs_calibration: calibration.stale
  denied --> idle
```

The camera indicator and a "Pause sensing" button are always visible. When paused, the camera track is stopped (the OS camera LED turns off).

### 11.1 Background operation (the main v1 constraint)
Users work in other apps, so the DeskTwin tab is usually hidden. Browsers throttle hidden tabs (timers, `requestAnimationFrame`), which can stall the frame loop.

- **v1 [Demo]:** the frame loop is driven by `HTMLVideoElement.requestVideoFrameCallback` in the worker pipeline rather than `requestAnimationFrame`. A small always-on-top **Document Picture-in-Picture** window (Chromium) shows the live posture gauge and hosts nudge cards, which keeps the page active and gives nudges a visible place while the user works elsewhere. Fallback: system notifications via the Notifications API.
- **Verified 2026-12-05 (Chrome, Windows):** with the tab hidden, the `requestVideoFrameCallback` loop drops from ~18 fps to **0 fps** within 10 s and stays there. So v1 needs a visible window: the UI offers the PiP window as soon as the camera starts. Second run pending: does `MediaStreamTrackProcessor` keep delivering frames while hidden, and does moving the video into PiP keep rVFC alive (`/bgtest.html` measures both)?
- **[Target]:** the Tauri tray app samples in the background (e.g. 20 s every 3 min) without any visible window.
- Jury Q&A answer: "In the browser, DeskTwin runs in a small always-on-top window; the desktop app removes even that."

---

## 12. User experience

### 12.1 Information architecture
| Screen | Purpose | Key elements |
|---|---|---|
| **Today** (home) | Live state + today at a glance | Camera preview with overlay (toggleable), posture gauge, blink rate, pulse estimate with quality badge, today's tiles, next suggested break |
| **Nudge card** (overlay) | One action | Message, "Why am I seeing this?", source link, buttons: Doing it / Not now / Remind me in 10 min |
| **Ask** (agent) | Questions + actions | Chat, claim chips, citations, "How I got this" trace, action confirmations |
| **Trends** | 14-day history | Posture-in-range by day, meeting vs non-meeting, blink trend, breaks; similar past episodes |
| **What works for you** | Bandit transparency | Per-intervention success estimate with uncertainty bars, number of tries, control comparison |
| **Check-in** | 10-second self-report | Energy, self-reported stress, eye and neck discomfort (1–5) |
| **Privacy** | Trust | "What leaves this device" live counter (minute rows sent, 0 images), consents, export, delete |
| **Team** (admins) | Aggregates | k ≥ 5 notice, posture-in-range and break adherence trends |

### 12.2 UX rules
1. **One nudge, one action, under 10 seconds.** No modal walls; cards slide in at a screen corner, never over the cursor.
2. **Explain every nudge.** The "why" line is computed by code from the trigger.
3. **Calm by default.** Max 8 nudges/day, cooldowns, no red alarm colours for normal drift; colour is never the only signal.
4. **Show uncertainty.** Pulse has a quality badge; "What works for you" shows ranges, not single numbers.
5. **Never mood language.** UI strings pass the banned-term check (see [testing.md](testing.md#compliance-checks)).
6. **Turkish first, English second;** all strings in i18n files.
7. **Respect focus:** no nudges in meetings; a "Focus 60 min" mode silences all but posture. ("Not while typing fast" needs global input, which only the desktop app can see: [Target].)

### 12.3 Visual design system (brief)
- Tokens: neutral slate surfaces, one accent (teal) for actions, semantic colours for states (`ok` green, `drift` amber, `poor` orange; never pure red for posture).
- Typography: Inter (UI), tabular numerals for metrics.
- Components: shadcn/ui (Card, Dialog, Toast, Tabs, Tooltip, Switch, Progress), Recharts for charts.
- Motion: 150–200 ms ease-out; respects `prefers-reduced-motion`.
- Dark and light themes; contrast ≥ 4.5:1 for text.
- Optional 3D posture avatar (three.js) on Today, mirroring head pitch and shoulder tilt, coloured by `posture_state`. It is a P2 demo feature, not core.
