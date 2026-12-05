# 0003. On-device sensing, physical signals only

Date: 2026-12-05 · Status: Accepted

## Context
- EU AI Act Art. 5(1)(f) prohibits AI systems that infer emotions from biometric data in the workplace (including home offices). The Commission's guidelines state the medical exception "does not extend to general well-being monitoring, such as stress or burnout detection". Consent does not create an exception. Physical states such as fatigue are outside the ban.
- Webcam heart-rate variability is unreliable (r ≈ 0.53 vs reference even at 60 s), so a "stress score" would be both illegal and inaccurate.
- The original project sketch sent raw `{r, g, b}` per frame to the backend and computed `hrv_stress_score` there.

## Decision
1. All computer vision and signal processing runs **in the browser** (MediaPipe in a Web Worker; POS rPPG in TypeScript).
2. The system measures and labels **physical signals only**: posture drift, blink rate, screen presence, pulse estimate (with signal quality).
3. **No field, label, endpoint or prompt infers stress, mood, burnout or emotion from camera data.** The only stress-related field is `checkins.self_reported_stress`, typed by the user.
4. The LLM is instructed (and output-checked) never to describe camera metrics as stress, mood or emotion.

## Consequences
- The 30 fps RGB trace never leaves the device; only `pulse_bpm` + `pulse_sqi` per minute does.
- Marketing and UI copy say "posture", "eye breaks", "pulse estimate", "fatigue cues", never "stress detection".
- A lint check in CI greps prompts and UI strings for banned terms (see [testing.md](../testing.md#compliance-checks)).

## Alternatives considered
- **Server-side rPPG** (original sketch): sends a biometric signal off-device for no accuracy gain.
- **"Stress score" with a consent screen:** prohibited regardless of consent in EU workplaces.
