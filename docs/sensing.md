# Sensing specification (on-device computer vision)

Everything here runs in the browser (v1: on the main thread, driven by `requestVideoFrameCallback`; a Web Worker is the Target if frame time exceeds budget). Code: `apps/web/src/sensing/`. Nothing in this pipeline sends frames, images, landmarks or RGB traces anywhere ([ADR 0003](adr/0003-on-device-physical-only-sensing.md)). Output is one `MinuteMetric` per minute ([api.md](api.md#minutemetric)).

Measured signals are **physical only**: posture drift, blinks, presence, pulse estimate. The pipeline has no emotion, stress or mood output, and must never gain one.

---

## 1. Pipeline

```mermaid
flowchart LR
  CAM[Camera or demo MP4<br/>640×480 @ 30 fps] --> BMP[ImageBitmap<br/>transfer to worker]
  BMP --> FACE[FaceLandmarker<br/>every frame]
  BMP --> POSE[PoseLandmarker<br/>every 6th frame ≈ 5 fps]
  FACE --> BL[Blink detector]
  FACE --> HP[Head pose + face scale]
  FACE --> ROI[Forehead + cheek ROI<br/>mean RGB]
  POSE --> SH[Shoulders: slouch ratio, tilt]
  ROI --> POS[POS rPPG → BPM + SQI]
  HP --> PST[Posture drift vs calibration]
  SH --> PST
  BL --> AGG[Per-second features → MinuteMetric]
  PST --> AGG
  POS --> AGG
  AGG --> TRG[Local triggers]
  AGG --> OUT[Outbox → POST /telemetry/minutes]
```

### Setup
- `@mediapipe/tasks-vision`, `runningMode: "VIDEO"`, `delegate: "GPU"` with fallback to `"CPU"` (the valid values are `"GPU"` and `"CPU"`).
- FaceLandmarker: `numFaces: 1`, `outputFaceBlendshapes: true`, `outputFacialTransformationMatrixes: true`.
- PoseLandmarker: lite model, `numPoses: 1`.
- **Do not mirror the frames fed to the models.** Mirroring swaps the `*Left`/`*Right` blendshapes. Mirror only the on-screen `<video>` via CSS.
- Camera constraints: `{ width: 640, height: 480, frameRate: 30 }`. Where `getCapabilities()` allows, set `exposureMode: "manual"` and `whiteBalanceMode: "manual"` after 3 s of auto-adjustment, which reduces rPPG noise. Ignore failures; many webcams don't support it.
- Budget: < 25% CPU on a mid-range laptop. If frame time exceeds 40 ms for 5 s, drop pose to 2 fps, then face to 15 fps (and mark pulse invalid, since POS needs a steady frame rate).

## 2. Calibration

5–10 s "sit the way you want to sit" snapshot, with a countdown:
- Require: one face, yaw within ±15°, stable (head-pitch SD < 2° over the window).
- Store median `head_pitch_deg`, `face_scale` (inter-ocular distance / frame width), `nose_shoulder_ratio`, `shoulder_tilt_deg`, `pose_visible` → `POST /calibrations`.
- **Stale calibration:** if the median face position or scale shifts by more than 25% for 10 min without posture alerts (camera or laptop moved), emit `calibration.stale` and prompt a recalibration.

## 3. Posture drift

No peer-reviewed validation exists for forward-head posture from a frontal webcam, and a 2D frontal view cannot separate neck flexion from leaning the whole trunk. So the product reports **drift from the user's own calibration**, never an absolute angle.

Per second (medians over the frames in that second):

| Feature | Computation |
|---|---|
| `head_pitch_delta_deg` | Pitch from the facial transformation matrix (rotation → Euler, X axis) minus calibration |
| `face_scale_ratio` | Current face scale / calibrated (> 1 = leaning in toward the screen) |
| `slouch_ratio_delta` | (nose-y − mid-shoulder-y) / shoulder width, minus calibration. Only when both shoulders have visibility > 0.6 |
| `shoulder_tilt_deg` | Angle of the shoulder line |

Drift score (0–1), weighted and clamped:
```
d = clamp( 0.40·max(0, pitch_delta − 5°)/15°
         + 0.35·max(0, face_scale_ratio − 1.08)/0.25
         + 0.25·max(0, −slouch_ratio_delta − 0.03)/0.12 , 0, 1)
```
If shoulders are not visible, renormalize over the face terms only. Frames with |yaw| > 30° are skipped (looking at a second monitor is not slouching).

`posture_state` per minute: `ok` if median d < 0.25, `drift` if < 0.55, `poor` otherwise, `unknown` if presence < 20 s. **Weights and thresholds are starting values to tune on the team, not validated cutoffs.**

## 4. Blinks

- Signal: `eyeBlinkLeft`, `eyeBlinkRight` blendshape scores; use the mean.
- Hysteresis: blink starts when the score rises above 0.5, ends when it falls below 0.3; duration 50–500 ms counts as a blink (longer = eyes closed, not counted).
- **Incomplete blink:** peak between 0.3 and 0.5 with a clear rise and fall; reported as `incomplete_blink_ratio`. Screen work raises incomplete blinks (7.0% vs 4.3% on paper) more consistently than it lowers the blink rate, so this ratio matters.
- `blink_rate_pm` = blinks / presence minutes.
- Per-user threshold check during calibration: ask for 3 deliberate blinks and confirm the detector sees them.
- Do not claim "blinking drops 60% on screens": evidence is mixed. Use the user's own baseline trend.

## 5. Pulse (rPPG, POS) {#pulse}

1. **ROI:** forehead polygon (landmarks around 10, 67, 109, 338, 297) and both cheeks (around 50, 280, 205, 425). Sample pixels from a downscaled `OffscreenCanvas`, average R, G, B per frame over skin pixels only (simple YCrCb skin mask).
2. **Buffer:** ring buffer of the last 15 s of (t, R, G, B), using frame timestamps (not an assumed fps); resample to 30 Hz by linear interpolation.
3. **POS** (Wang et al. 2017): sliding windows of 1.6 s (48 samples): normalize each channel by its window mean; `S1 = G − B`, `S2 = −2R + G + B`; `h = S1 + (σ(S1)/σ(S2))·S2`; overlap-add into the pulse signal.
4. **Filter:** zero-phase Butterworth band-pass 0.7–3.5 Hz (42–210 bpm), order 2.
5. **Spectrum:** Hann window, zero-padded FFT over the last 10–15 s; peak frequency → BPM.
6. **SQI:** spectral SNR in dB = power within ±0.1 Hz of the peak and its first harmonic, vs the rest of the 0.7–3.5 Hz band.
7. **Gate:** `pulse_valid = SQI ≥ τ` **and** head motion low (face-center SD < 2% of frame width over the window) **and** presence ≥ 45 s that minute. τ is tuned on the team's own oximeter validation (start around 3 dB).
8. **Smoothing:** median of the last 5 valid readings; per-minute `pulse_bpm` = median of valid seconds.

Expected accuracy (literature): POS ≈ 1.1 bpm MAE on still, well-lit faces (arXiv 2503.11697); > 10 bpm with motion and on darker skin tones in mobile video (arXiv 2302.03840). **HRV is not computed** (webcam RMSSD agreed with reference at only r ≈ 0.53 even with 60 s recordings).

The UI shows pulse only with its quality badge and the label "pulse estimate (wellness, not medical)".

**Stretch [Target]:** FacePhys (arXiv 2512.06275; 3.6 MB, about 9.5 ms/frame in mobile browsers) as an optional neural estimator, if its weights and licence allow.

## 6. Presence and sessions
- `presence_s`: seconds with a detected face in the minute.
- A session ends after 5 min without presence; `v_sessions` derives sessions server-side.

## 7. Local triggers {#triggers}

Evaluated every 10 s on per-second features; on fire → `POST /nudges/evaluate` ([api.md](api.md#nudges)).

| Trigger | Condition | Severity |
|---|---|---|
| `posture_drift` | drift d ≥ 0.4 sustained for ≥ 60 s (≥ 80% of seconds) | mean d over the window |
| `low_blink` | rolling 5-min blink rate < 60% of the user's 14-day baseline (or < 8/min with no baseline yet), presence ≥ 4 min | 1 − rate/baseline |
| `long_session` | continuous presence ≥ 50 min without a ≥ 3-min absence | minutes / 90, capped at 1 |

After firing, the same trigger is muted locally for 10 min regardless of the server decision. If offline, the client shows the guideline's approved instruction from a bundled template set instead.

## 8. Demo source switch
`source.ts` exposes `camera | file`. The file source plays a recorded MP4 (good light, consented team member) into the same `<video>` element, so the whole pipeline runs unchanged. The UI labels it "Recorded source" to stay honest.

## 9. Validation plan
| Check | Method | Pass |
|---|---|---|
| Pulse | 3 people × still / typing / post-exercise, 60 s each, vs finger pulse oximeter | Report MAE per condition (no fixed pass bar; publish honestly) |
| Blink | 3 people, 2 min each, manual count from a screen recording (recording kept local and deleted) | Detection F1 ≥ 0.9 |
| Posture | Scripted: calibrate → slouch → lean in → recover, 3 people | Trigger within 90 s of sustained slouch; no trigger when turning to a second monitor |
| Performance | Chrome performance panel on the demo laptop | Main thread < 8 ms/frame; worker < 30 ms/frame |
