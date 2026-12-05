# Product requirements (PRD)

**Product:** DeskTwin (working name) · **Case:** A2: Health & Wellbeing · **Status:** v1 for the hackathon MVP, with the pilot scope noted · **Date:** 2026-12-05

---

## 1. Problem

People who work at screens all day get neck and back pain and tired, dry eyes, and they skip breaks, especially on meeting-heavy days.
- Computer vision syndrome: pooled prevalence about **66%** across 45 studies (Sci Rep 2023).
- Musculoskeletal disorders are the **EU's most common work-related health problem** (EU-OSHA).
- Turkish law already requires employers to train screen workers on posture and eye rest and to plan breaks (2013 display-screen regulation under İSG Law 6331, Articles 5–9), but there is no practical way to support it day to day.

Today's tools fail in one of three ways:
1. **Blind timers** (Stretchly, Workrave, LookAway): remind on a clock, without knowing whether you're slouching or need a break right now.
2. **Single-signal apps** (webcam posture apps, AirPods posture): one signal, no context, no learning.
3. **Hardware or "emotion AI"**: wearables cost money and adoption; camera "stress detection" is banned in EU workplaces (AI Act Art. 5(1)(f)).

Full landscape: [competitors.md](competitors.md).

## 2. Solution

A web app (desktop app later) that uses only the laptop webcam, processed on the device, to notice **posture drift, low blinking and long sessions**, and then:
- delivers **one well-timed micro-break** (never during meetings), explained and sourced;
- **learns which break works for you**, measured by the camera in the minutes afterwards;
- lets you **ask questions about your own patterns** and have the agent **book breaks into your calendar**, with every number verified against your data.

Video never leaves the device. Only minute-level physical metrics are uploaded, with consent.

## 3. Users and personas

| Persona | Context | Needs | Success for them |
|---|---|---|---|
| **Elif, 29, software developer (hybrid, Istanbul)** | 9–10 h/day at a laptop, neck pain by afternoon | Fewer, smarter reminders; no surveillance | Neck pain less often; doesn't feel nagged |
| **Murat, 41, finance analyst** | Back-to-back meetings, eyes burn by 16:00 | Breaks that fit his calendar | Breaks actually happen on meeting-heavy days |
| **Dr. Ayşe, workplace physician at an OSGB** | Serves 30 client companies | Evidence of screen-work measures for compliance; aggregate trends | Reports for the display-screen regulation without individual surveillance |
| **HR / wellbeing lead** | Buys wellbeing benefits | Adoption and outcome numbers, low legal risk | Measurable adherence; employees trust it |

Primary user: the employee (Elif, Murat). Buyer: employer or OSGB (Ayşe, HR lead).

## 4. Goals and non-goals

### Goals
- G1: Users take more effective breaks: nudge acceptance ≥ 35%, measured posture or blink recovery after accepted nudges.
- G2: Users trust it: ≥ 80% keep sensing enabled after week 2 in the pilot.
- G3: Answers are correct: agent numeric accuracy ≥ 90% on the eval suite; 0 ungrounded numbers shown.
- G4: Legal by design under the EU AI Act, KVKK and GDPR.

### Non-goals
- No diagnosis, no medical claims, no medical-device intended purpose.
- **No emotion, stress, mood or burnout inference from camera, pulse or calendar data.** Stress appears only as a self-reported check-in.
- No individual-level data for employers.
- No HRV, blood pressure, SpO₂ or other vitals beyond a pulse estimate.
- No mobile app in v1.

## 5. User stories and acceptance criteria

| ID | Story | Acceptance criteria | Priority |
|---|---|---|---|
| US-1 | As a user, I calibrate my posture in under 15 s | Calibration completes in ≤ 10 s with one face and a stable head; recalibration offered when the camera moves | P0 |
| US-2 | As a user, I get a nudge when I slouch for a while, not instantly | Trigger after ≥ 60 s sustained drift; no nudge during meetings, within 15 min of the last, or above 8/day (not while typing fast: desktop app only) | P0 |
| US-3 | As a user, I understand why I got a nudge and where the advice comes from | Card shows a code-generated "why" line and a guideline source link | P0 |
| US-4 | As a user, I see my blink rate and a pulse estimate | Blink rate updates each minute; pulse shown only when the quality gate passes, with a "wellness estimate" label | P0 |
| US-5 | As a user, I ask about my patterns and get correct numbers | Every number links to the query it came from; grounding check passes or the claim is removed | P0 |
| US-6 | As a user, I let the agent book a break into my calendar | The agent proposes; nothing is written until I confirm; the event appears in my calendar | P0 |
| US-7 | As a user, I see which break works best for me | Per-intervention success estimate with uncertainty and number of tries | P1 |
| US-8 | As a user, I control what leaves my device | Per-purpose consent toggles; pulse off by default; live counter of uploaded rows; 0 images | P0 |
| US-9 | As a user, I can export or delete everything | Export ZIP within 15 min; deletion complete within 30 days | P1 (pilot) |
| US-10 | As a user, I log how I feel in 10 s | Check-in: energy, self-reported stress, eye and neck discomfort (1–5) | P1 |
| US-11 | As an org admin, I see team trends without individuals | Only cells with ≥ 5 users; no pulse; access audited | P1 (pilot) |
| US-12 | As a user, the app works offline | Sensing and local template nudges continue; data syncs later | P1 |
| US-13 | As a user, I use it in Turkish or English | All UI and nudges in the chosen language | P0 |

## 6. Success metrics

| Metric | Hackathon demo | Pilot target |
|---|---|---|
| Nudge acceptance rate | shown on seeded data | ≥ 35% |
| Posture-in-range % change (week 4 vs week 1) | — | +10 points |
| Nudges suppressed for receptivity (meetings, typing) | visible in log | 20–40% (shows restraint) |
| Agent numeric accuracy (eval suite) | reported live | ≥ 90% |
| Grounding failure rate | reported | < 5% |
| Weekly active users / enrolled | — | ≥ 60% |
| Sensing kept on after week 2 | — | ≥ 80% |
| NPS | — | ≥ 30 |

## 7. Business model

- **Free individual tier:** on-device sensing, nudges, limited agent questions (e.g. 10/week).
- **Team / Business:** **$2–4 per seat per month** (TRY pricing for Turkey): unlimited agent, calendar actions, team aggregates, admin, SSO later.
- **OSGB partner plan:** per-client-company licence + compliance reporting for the display-screen regulation; OSGBs resell to their client companies.
- Price anchors (verify before quoting): break timers free–$15/year; Headspace for Work about $12–36/employee/year at scale; Calm Business about $70/seat/year self-serve; Microsoft Viva Insights from about $6/user/month ([competitors.md](competitors.md)).
- **Market:** corporate wellness about $55–75B (2025, analyst estimates vary). Turkey: about 2,570 OSGBs serving about 773,000 workplaces (secondary source); bottom-up SAM = screen workers reachable via OSGB partners × seat price (label as an estimate in the deck).

## 8. Constraints and assumptions

- Laptop webcam quality and lighting vary; pulse will be unavailable for some users and conditions.
- Frontal posture is a relative "drift" measure, not a clinical angle.
- **v1 runs in the browser and needs a visible window:** a small always-on-top Picture-in-Picture window keeps sensing alive while the user works in other apps (browsers throttle hidden tabs). The desktop tray app in the pilot removes this. See [design.md §11.1](design.md#111-background-operation-the-main-v1-constraint).
- LLM providers must offer zero data retention for calls with user data.

## 9. Open questions

| # | Question | Owner | Needed by |
|---|---|---|---|
| Q1 | OSGB workplace physicians may expect individual-level data. Do we offer physician-only individual summaries under a separate explicit KVKK consent? | Product + legal | Before any OSGB pilot |
| Q2 | Final product name and trademark check | Team | Before the pilot |
| Q3 | Data residency: Turkey-hosted vs EU-hosted with KVKK transfer safeguards | Tech + legal | Pilot week 2 |
| Q4 | Wellness-claim wording reviewed against EU MDR / Turkish medical-device rules | Legal | Pilot week 2 |
