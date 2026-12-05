// Posture features and drift score vs the user's own calibration (docs/sensing.md §2-3).

export type Pt = { x: number; y: number; z?: number; visibility?: number };

export type Calibration = {
  head_pitch_deg: number;
  face_scale: number;
  nose_shoulder_ratio: number | null;
  shoulder_tilt_deg: number | null;
  pose_visible: boolean;
};

export type FrameFeatures = {
  pitch: number; // degrees
  yaw: number; // degrees
  faceScale: number; // inter-ocular distance / frame width
  noseShoulder: number | null; // (mid-shoulder y − nose y) / shoulder width; shrinks when slouching
  shoulderTilt: number | null; // degrees
  faceCx: number; // face centre x, fraction of frame width (motion check)
};

const DEG = 180 / Math.PI;

/** Pitch and yaw from MediaPipe's 4×4 column-major facial transformation matrix. */
export function headAngles(m: ArrayLike<number>): { pitch: number; yaw: number } {
  // R(row, col) = m[col * 4 + row]
  return { pitch: Math.atan2(m[6], m[10]) * DEG, yaw: Math.asin(Math.max(-1, Math.min(1, -m[2]))) * DEG };
}

/** Face landmarks are normalized to the frame; convert y to x-units so distances aren't skewed by aspect. */
export function faceScale(face: Pt[], aspect: number): number {
  const a = face[33],
    b = face[263]; // outer eye corners
  return Math.hypot(a.x - b.x, (a.y - b.y) / aspect);
}

export function shoulderFeatures(pose: Pt[] | undefined, aspect: number) {
  if (!pose) return { noseShoulder: null, shoulderTilt: null };
  const nose = pose[0],
    l = pose[11],
    r = pose[12];
  if ((l.visibility ?? 0) < 0.6 || (r.visibility ?? 0) < 0.6) return { noseShoulder: null, shoulderTilt: null };
  const width = Math.hypot(l.x - r.x, (l.y - r.y) / aspect);
  if (width < 1e-3) return { noseShoulder: null, shoulderTilt: null };
  return {
    noseShoulder: ((l.y + r.y) / 2 - nose.y) / aspect / width,
    shoulderTilt: Math.atan2((l.y - r.y) / aspect, l.x - r.x) * DEG,
  };
}

/**
 * Drift 0–1 (docs/sensing.md §3). Returns null for frames to skip (|yaw| > 30°: second monitor, not slouching).
 * shortcut: pitch uses |delta| because the matrix sign convention isn't verified on real users yet; the debug
 * overlay shows signed pitch, switch to max(0, signed) once "nod down" is confirmed to be positive.
 */
export function driftScore(f: FrameFeatures, cal: Calibration): number | null {
  if (Math.abs(f.yaw) > 30) return null;
  const pitch = 0.4 * (Math.max(0, Math.abs(f.pitch - cal.head_pitch_deg) - 5) / 15);
  const lean = 0.35 * (Math.max(0, f.faceScale / cal.face_scale - 1.08) / 0.25);
  if (f.noseShoulder != null && cal.nose_shoulder_ratio != null) {
    const slouch = 0.25 * (Math.max(0, -(f.noseShoulder - cal.nose_shoulder_ratio) - 0.03) / 0.12);
    return Math.min(1, pitch + lean + slouch);
  }
  return Math.min(1, (pitch + lean) / 0.75); // shoulders not visible: renormalize over the face terms
}

export const postureState = (medianDrift: number | null, presenceS: number) =>
  presenceS < 20 || medianDrift == null ? "unknown" : medianDrift < 0.25 ? "ok" : medianDrift < 0.55 ? "drift" : "poor";
