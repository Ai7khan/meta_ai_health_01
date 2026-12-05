// Frames → per-second features → one MinuteMetric per wall-clock minute (docs/sensing.md §3-6).
// Time comes from frame timestamps, never timers: throttled pages delay timers but frames carry true time.

import type { BlinkEvent } from "./blink";
import { estimatePulse, median, std, type RgbSample } from "./pos";
import { postureState, type FrameFeatures } from "./posture";

export type Frame = {
  t: number; // epoch ms
  feats: FrameFeatures | null; // null = no face
  drift: number | null;
  deltas: { pitch: number; scale: number; slouch: number | null } | null; // vs calibration
  blink: BlinkEvent | null;
  rgb: { r: number; g: number; b: number } | null;
};

export type SecondFeatures = {
  t: number;
  present: boolean;
  drift: number | null;
  fps: number;
  bpm: number | null;
  snrDb: number | null;
  pulseOk: boolean;
};

export type MinuteMetric = {
  ts: string;
  presence_s: number;
  posture_state: "ok" | "drift" | "poor" | "unknown";
  posture_drift: number | null;
  head_pitch_delta_deg: number | null;
  face_scale_ratio: number | null;
  slouch_ratio_delta: number | null;
  shoulder_tilt_deg: number | null;
  blink_count: number | null;
  blink_rate_pm: number | null;
  incomplete_blink_ratio: number | null;
  pulse_bpm: number | null;
  pulse_sqi: number | null;
  pulse_valid: boolean;
  in_meeting: boolean;
  calibration_id: string | null;
  client_version: string;
};

export const SNR_MIN_DB = 3; // starting τ; tune on the oximeter validation (docs/sensing.md §5)
const round = (v: number | null | undefined, d = 3) => (v == null || Number.isNaN(v) ? null : +v.toFixed(d));
const med = (a: number[]) => (a.length ? median(a) : null);

export class Aggregator {
  onSecond?: (s: SecondFeatures) => void;
  onMinute?: (m: MinuteMetric) => void;
  pulseAllowed = false; // sensing_health consent
  calibrationId: string | null = null;

  private sec: Frame[] = [];
  private secStart = 0;
  private rgb: RgbSample[] = [];
  private centers: { t: number; x: number }[] = [];
  private lastPulse: number[] = [];
  private min = this.emptyMinute(0);

  private emptyMinute(start: number) {
    return {
      start,
      seconds: [] as SecondFeatures[],
      drift: [] as number[],
      pitch: [] as number[],
      scale: [] as number[],
      slouch: [] as number[],
      tilt: [] as number[],
      blinks: 0,
      incomplete: 0,
    };
  }

  push(f: Frame) {
    const second = Math.floor(f.t / 1000) * 1000;
    if (!this.secStart) {
      this.secStart = second;
      this.min = this.emptyMinute(Math.floor(f.t / 60000) * 60000);
    }
    if (second !== this.secStart) this.closeSecond(second);
    this.sec.push(f);
    if (f.blink) f.blink.complete ? this.min.blinks++ : this.min.incomplete++;
    if (f.rgb && f.feats) {
      this.rgb.push({ t: f.t, ...f.rgb });
      this.centers.push({ t: f.t, x: f.feats.faceCx });
    }
    const cut = f.t - 15_000;
    while (this.rgb.length && this.rgb[0].t < cut) this.rgb.shift();
    while (this.centers.length && this.centers[0].t < cut) this.centers.shift();
  }

  private closeSecond(nextSecond: number) {
    const frames = this.sec;
    const withFace = frames.filter((x) => x.feats);
    const present = withFace.length >= frames.length / 2 && withFace.length > 0;
    const drifts = withFace.map((x) => x.drift).filter((d): d is number => d != null);
    const drift = med(drifts);

    let bpm: number | null = null,
      snrDb: number | null = null,
      pulseOk = false;
    const p = present ? estimatePulse(this.rgb) : null;
    if (p) {
      bpm = p.bpm;
      snrDb = p.snrDb;
      const fps = this.rgb.length / ((this.rgb[this.rgb.length - 1].t - this.rgb[0].t) / 1000);
      const steady = std(this.centers.map((c) => c.x)) < 0.02;
      pulseOk = this.pulseAllowed && snrDb >= SNR_MIN_DB && steady && fps >= 20;
      if (pulseOk) this.lastPulse = [...this.lastPulse.slice(-4), bpm];
      if (pulseOk) bpm = median(this.lastPulse);
    }
    const s: SecondFeatures = { t: this.secStart, present, drift, fps: frames.length, bpm, snrDb, pulseOk };
    this.onSecond?.(s);

    this.min.seconds.push(s);
    if (present) {
      if (drift != null) this.min.drift.push(drift);
      const d = withFace.map((x) => x.deltas).filter((x) => x != null);
      if (d.length) {
        this.min.pitch.push(median(d.map((x) => x.pitch)));
        this.min.scale.push(median(d.map((x) => x.scale)));
        const sl = d.map((x) => x.slouch).filter((x): x is number => x != null);
        if (sl.length) this.min.slouch.push(median(sl));
      }
      const tilts = withFace.map((x) => x.feats!.shoulderTilt).filter((x): x is number => x != null);
      if (tilts.length) this.min.tilt.push(median(tilts));
    }

    this.sec = [];
    this.secStart = nextSecond;
    const minute = Math.floor(nextSecond / 60000) * 60000;
    if (minute !== this.min.start) {
      this.onMinute?.(this.buildMinute());
      this.min = this.emptyMinute(minute);
    }
  }

  buildMinute(): MinuteMetric {
    const m = this.min;
    const presence = m.seconds.filter((s) => s.present).length;
    const valid = m.seconds.filter((s) => s.pulseOk && s.bpm != null);
    const pulseValid = this.pulseAllowed && presence >= 45 && valid.length >= 10;
    const total = m.blinks + m.incomplete;
    return {
      ts: new Date(m.start).toISOString(),
      presence_s: Math.min(60, presence),
      posture_state: postureState(med(m.drift), presence),
      posture_drift: round(med(m.drift)),
      head_pitch_delta_deg: round(med(m.pitch), 1),
      face_scale_ratio: round(med(m.scale)),
      slouch_ratio_delta: round(med(m.slouch)),
      shoulder_tilt_deg: round(med(m.tilt), 1),
      blink_count: presence ? m.blinks : null,
      blink_rate_pm: presence >= 20 ? round(m.blinks / (presence / 60), 1) : null,
      incomplete_blink_ratio: total ? round(m.incomplete / total) : null,
      pulse_bpm: pulseValid ? round(median(valid.map((s) => s.bpm!)), 1) : null,
      pulse_sqi: pulseValid ? round(median(valid.map((s) => s.snrDb!)), 2) : null,
      pulse_valid: pulseValid,
      in_meeting: false, // derived server-side from calendar busy blocks
      calibration_id: this.calibrationId,
      client_version: "web-0.1.0",
    };
  }
}
