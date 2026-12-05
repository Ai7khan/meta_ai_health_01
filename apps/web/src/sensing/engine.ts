// Camera frames → MediaPipe → features → Aggregator (docs/sensing.md §1).
// shortcut: runs on the main thread, not a Web Worker; move to a worker if frame time exceeds budget.
// Frames are NOT mirrored for the models (mirroring swaps *Left/*Right blendshapes); only the <video> CSS is.

import { FaceLandmarker, FilesetResolver, PoseLandmarker } from "@mediapipe/tasks-vision";
import { Aggregator, type SecondFeatures } from "./aggregator";
import { BlinkDetector } from "./blink";
import { median, std } from "./pos";
import {
  driftScore,
  faceScale,
  headAngles,
  shoulderFeatures,
  type Calibration,
  type FrameFeatures,
  type Pt,
} from "./posture";

export type Live = {
  fps: number;
  face: boolean;
  pitch: number | null;
  yaw: number | null;
  scaleRatio: number | null;
  drift: number | null;
  blinks: number;
  bpm: number | null;
  snrDb: number | null;
  pulseOk: boolean;
  presenceS: number;
  shoulders: boolean;
};

const FOREHEAD = [10, 67, 109, 338, 297];
const CHEEK_L = [50, 205, 187, 123];
const CHEEK_R = [280, 425, 411, 352];
// 320×240 (not 160×120): the pulse is < 1 brightness step, so averaging needs many skin pixels.
const ROI_W = 320,
  ROI_H = 240;

async function createModels() {
  const fileset = await FilesetResolver.forVisionTasks("/mediapipe");
  const make = async (delegate: "GPU" | "CPU") =>
    Promise.all([
      FaceLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: "/models/face_landmarker.task", delegate },
        runningMode: "VIDEO",
        numFaces: 1,
        outputFaceBlendshapes: true,
        outputFacialTransformationMatrixes: true,
      }),
      PoseLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: "/models/pose_landmarker_lite.task", delegate },
        runningMode: "VIDEO",
        numPoses: 1,
      }),
    ]);
  try {
    return await make("GPU");
  } catch {
    return make("CPU");
  }
}

export class SensingEngine {
  readonly agg = new Aggregator();
  calibration: Calibration | null = null;
  live: Live = {
    fps: 0, face: false, pitch: null, yaw: null, scaleRatio: null, drift: null,
    blinks: 0, bpm: null, snrDb: null, pulseOk: false, presenceS: 0, shoulders: false,
  }; // prettier-ignore

  private face!: FaceLandmarker;
  private pose!: PoseLandmarker;
  private blink = new BlinkDetector();
  private canvas = new OffscreenCanvas(ROI_W, ROI_H);
  private ctx = this.canvas.getContext("2d", { willReadFrequently: true })!;
  private frameNo = 0;
  private lastPose: Pt[] | undefined;
  private running = false;
  private calibSamples: FrameFeatures[] | null = null;
  private secondListeners = new Set<(s: SecondFeatures) => void>();

  constructor(private video: HTMLVideoElement) {
    this.agg.onSecond = (s) => {
      this.live.fps = s.fps;
      this.live.bpm = s.bpm;
      this.live.snrDb = s.snrDb;
      this.live.pulseOk = s.pulseOk;
      if (s.present) this.live.presenceS++;
      this.secondListeners.forEach((fn) => fn(s));
    };
  }

  onSecond(fn: (s: SecondFeatures) => void) {
    this.secondListeners.add(fn);
    return () => this.secondListeners.delete(fn);
  }

  async start() {
    [this.face, this.pose] = await createModels();
    this.running = true;
    setTimeout(() => this.lockExposure(), 3000); // after auto-exposure settles (docs/sensing.md §1)
    this.video.requestVideoFrameCallback(this.tick);
  }

  /** Fixed exposure/white balance removes slow brightness swings that swamp rPPG. Many webcams refuse: ignore. */
  private async lockExposure() {
    const track = (this.video.srcObject as MediaStream | null)?.getVideoTracks()[0];
    const caps = (track?.getCapabilities?.() ?? {}) as Record<string, string[] | undefined>;
    const adv: Record<string, string> = {};
    if (caps.exposureMode?.includes("manual")) adv.exposureMode = "manual";
    if (caps.whiteBalanceMode?.includes("manual")) adv.whiteBalanceMode = "manual";
    if (!track || !Object.keys(adv).length) return;
    await track.applyConstraints({ advanced: [adv as MediaTrackConstraintSet] }).catch(() => {});
  }

  stop() {
    this.running = false;
    this.face?.close();
    this.pose?.close();
  }

  /** Collect `ms` of frames while the user sits well; resolves with medians or rejects if unstable. */
  calibrate(ms = 8000): Promise<Calibration> {
    this.calibSamples = [];
    return new Promise((resolve, reject) =>
      setTimeout(() => {
        const s = this.calibSamples ?? [];
        this.calibSamples = null;
        if (s.length < 30) return reject(new Error("no_face"));
        if (std(s.map((x) => x.pitch)) > 2 || Math.abs(median(s.map((x) => x.yaw))) > 15)
          return reject(new Error("unstable"));
        const ns = s.map((x) => x.noseShoulder).filter((x): x is number => x != null);
        const tilt = s.map((x) => x.shoulderTilt).filter((x): x is number => x != null);
        const cal: Calibration = {
          head_pitch_deg: median(s.map((x) => x.pitch)),
          face_scale: median(s.map((x) => x.faceScale)),
          nose_shoulder_ratio: ns.length > s.length / 2 ? median(ns) : null,
          shoulder_tilt_deg: tilt.length > s.length / 2 ? median(tilt) : null,
          pose_visible: ns.length > s.length / 2,
        };
        this.calibration = cal;
        resolve(cal);
      }, ms),
    );
  }

  private tick = (now: DOMHighResTimeStamp) => {
    if (!this.running) return;
    try {
      this.process(now);
    } finally {
      this.video.requestVideoFrameCallback(this.tick);
    }
  };

  private process(now: number) {
    const t = performance.timeOrigin + now;
    const v = this.video;
    const aspect = v.videoWidth / v.videoHeight || 4 / 3;
    const res = this.face.detectForVideo(v, now);
    if (this.frameNo++ % 6 === 0) this.lastPose = this.pose.detectForVideo(v, now).landmarks[0];

    const lm = res.faceLandmarks[0];
    if (!lm) {
      this.live.face = false;
      this.agg.push({ t, feats: null, drift: null, deltas: null, blink: null, rgb: null });
      return;
    }
    const { pitch, yaw } = headAngles(res.facialTransformationMatrixes[0].data);
    const sh = shoulderFeatures(this.lastPose, aspect);
    const feats: FrameFeatures = {
      pitch,
      yaw,
      faceScale: faceScale(lm, aspect),
      noseShoulder: sh.noseShoulder,
      shoulderTilt: sh.shoulderTilt,
      faceCx: lm[1].x,
    };
    this.calibSamples?.push(feats);

    const cats = res.faceBlendshapes[0]?.categories ?? [];
    const score = (name: string) => cats.find((c) => c.categoryName === name)?.score ?? 0;
    const blink = this.blink.push(t, (score("eyeBlinkLeft") + score("eyeBlinkRight")) / 2);
    if (blink?.complete) this.live.blinks++;

    const cal = this.calibration;
    const drift = cal ? driftScore(feats, cal) : null;
    const deltas = cal
      ? {
          pitch: pitch - cal.head_pitch_deg,
          scale: feats.faceScale / cal.face_scale,
          slouch: feats.noseShoulder != null && cal.nose_shoulder_ratio != null ? feats.noseShoulder - cal.nose_shoulder_ratio : null,
        }
      : null;

    Object.assign(this.live, {
      face: true,
      pitch,
      yaw,
      scaleRatio: deltas?.scale ?? null,
      drift,
      shoulders: sh.noseShoulder != null,
    });
    this.agg.push({ t, feats, drift, deltas, blink, rgb: this.sampleSkin(lm) });
  }

  /** Mean RGB over forehead + cheek boxes on a downscaled copy, skin pixels only (YCrCb mask). */
  private sampleSkin(lm: Pt[]) {
    this.ctx.drawImage(this.video, 0, 0, ROI_W, ROI_H);
    let r = 0,
      g = 0,
      b = 0,
      n = 0;
    for (const ids of [FOREHEAD, CHEEK_L, CHEEK_R]) {
      const xs = ids.map((i) => lm[i].x * ROI_W),
        ys = ids.map((i) => lm[i].y * ROI_H);
      const x0 = Math.max(0, Math.floor(Math.min(...xs))),
        y0 = Math.max(0, Math.floor(Math.min(...ys)));
      const w = Math.min(ROI_W - x0, Math.ceil(Math.max(...xs)) - x0),
        h = Math.min(ROI_H - y0, Math.ceil(Math.max(...ys)) - y0);
      if (w < 2 || h < 2) continue;
      const px = this.ctx.getImageData(x0, y0, w, h).data;
      for (let i = 0; i < px.length; i += 4) {
        const R = px[i],
          G = px[i + 1],
          B = px[i + 2];
        const cr = 128 + 0.5 * R - 0.4187 * G - 0.0813 * B;
        const cb = 128 - 0.1687 * R - 0.3313 * G + 0.5 * B;
        if (cr < 133 || cr > 173 || cb < 77 || cb > 127) continue;
        r += R;
        g += G;
        b += B;
        n++;
      }
    }
    return n > 20 ? { r: r / n, g: g / n, b: b / n } : null;
  }
}
