import { describe, expect, it } from "vitest";
import { Aggregator, type Frame, type MinuteMetric } from "./aggregator";
import { BlinkDetector } from "./blink";
import { estimatePulse, type RgbSample } from "./pos";
import { driftScore, type Calibration, type FrameFeatures } from "./posture";

// Deterministic PRNG so tests never flake.
function rng(seed: number) {
  return () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296) * 2 - 1;
}

function skin(hz: number, seconds: number, noise: number, seed = 1): RgbSample[] {
  const r = rng(seed),
    out: RgbSample[] = [];
  for (let i = 0; i < seconds * 30; i++) {
    const t = (i * 1000) / 30 + r() * 3; // jittered timestamps, like real frames
    const pulse = Math.sin((2 * Math.PI * hz * t) / 1000);
    // Pulse is strongest in green (haemoglobin absorption), weaker in red/blue.
    out.push({ t, r: 150 + 0.2 * pulse + noise * r(), g: 110 + 0.5 * pulse + noise * r(), b: 90 + 0.1 * pulse + noise * r() });
  }
  return out;
}

describe("POS pulse", () => {
  it("recovers 72 bpm from a 1.2 Hz signal with noise", () => {
    const p = estimatePulse(skin(1.2, 15, 0.3))!;
    expect(Math.abs(p.bpm - 72)).toBeLessThan(2);
    expect(p.snrDb).toBeGreaterThan(3);
  });
  it("recovers 100 bpm", () => {
    expect(Math.abs(estimatePulse(skin(100 / 60, 15, 0.3))!.bpm - 100)).toBeLessThan(2);
  });
  it("fails the SNR gate on pure noise", () => {
    expect(estimatePulse(skin(1.2, 15, 0, 2).map((s, i) => ({ ...s, ...noiseOnly(i) })))!.snrDb).toBeLessThan(3);
  });
  it("needs at least 10 s of data", () => {
    expect(estimatePulse(skin(1.2, 5, 0.3))).toBeNull();
  });
});
const nr = rng(7);
const noiseOnly = (_i: number) => ({ r: 150 + nr(), g: 110 + nr(), b: 90 + nr() });

describe("blink detector", () => {
  const run = (trace: [number, number][]) => {
    const d = new BlinkDetector();
    return trace.map(([t, s]) => d.push(t, s)).filter((e) => e);
  };
  it("counts a 150 ms blink as complete", () => {
    expect(run([[0, 0.1], [50, 0.7], [200, 0.2]])).toEqual([{ t: 200, complete: true }]); // prettier-ignore
  });
  it("counts a partial closure as incomplete", () => {
    expect(run([[0, 0.1], [50, 0.4], [150, 0.2]])).toEqual([{ t: 150, complete: false }]); // prettier-ignore
  });
  it("ignores a 700 ms closure (eyes closed, not a blink)", () => {
    expect(run([[0, 0.1], [50, 0.8], [750, 0.1]])).toEqual([]); // prettier-ignore
  });
});

describe("drift score", () => {
  const cal: Calibration = { head_pitch_deg: 0, face_scale: 0.1, nose_shoulder_ratio: 0.6, shoulder_tilt_deg: 0, pose_visible: true };
  const base: FrameFeatures = { pitch: 0, yaw: 0, faceScale: 0.1, noseShoulder: 0.6, shoulderTilt: 0, faceCx: 0.5 };
  it("is 0 at the calibrated posture", () => expect(driftScore(base, cal)).toBe(0));
  it("saturates at 1", () =>
    expect(driftScore({ ...base, pitch: 40, faceScale: 0.2, noseShoulder: 0.2 }, cal)).toBe(1));
  it("renormalizes over face terms when shoulders are hidden", () => {
    const d = driftScore({ ...base, pitch: 20, noseShoulder: null }, cal)!;
    expect(d).toBeCloseTo(0.4 / 0.75, 5);
  });
  it("counts nodding down but not looking up", () => {
    expect(driftScore({ ...base, pitch: 20 }, cal)).toBeGreaterThan(0);
    expect(driftScore({ ...base, pitch: -20 }, cal)).toBe(0);
  });
  it("skips frames looking at a second monitor", () => expect(driftScore({ ...base, yaw: 35 }, cal)).toBeNull());
});

describe("aggregator", () => {
  const frame = (t: number, face: boolean, drift = 0.1): Frame => ({
    t,
    feats: face ? { pitch: 0, yaw: 0, faceScale: 0.1, noseShoulder: null, shoulderTilt: null, faceCx: 0.5 } : null,
    drift: face ? drift : null,
    deltas: face ? { pitch: 0, scale: 1, slouch: null } : null,
    blink: null,
    rgb: null,
  });
  const runMinute = (presentSeconds: number, drift = 0.1) => {
    const a = new Aggregator(),
      out: MinuteMetric[] = [];
    a.onMinute = (m) => out.push(m);
    const t0 = Date.UTC(2026, 11, 5, 10, 0, 0);
    for (let i = 0; i < 61 * 10; i++) a.push(frame(t0 + i * 100, i / 10 < presentSeconds, drift));
    return out[0];
  };
  it("emits one row per minute with presence and posture", () => {
    const m = runMinute(60);
    expect(m.ts).toBe("2026-12-05T10:00:00.000Z");
    expect(m.presence_s).toBe(60);
    expect(m.posture_state).toBe("ok");
  });
  it("marks posture unknown under 20 s of presence", () => expect(runMinute(15).posture_state).toBe("unknown"));
  it("classifies sustained drift", () => expect(runMinute(60, 0.4).posture_state).toBe("drift"));
  it("never reports pulse without consent", () => expect(runMinute(60).pulse_valid).toBe(false));
});
