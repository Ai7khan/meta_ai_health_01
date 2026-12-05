// Blink detection with hysteresis on the mean eyeBlink blendshape score (docs/sensing.md §4).

export type BlinkEvent = { t: number; complete: boolean };

const START = 0.5,
  END = 0.3,
  MIN_MS = 50,
  MAX_MS = 500;

export class BlinkDetector {
  private closedSince: number | null = null;
  // Incomplete blink: rises above END, never crosses START, falls back within MIN..MAX ms.
  private partialSince: number | null = null;

  /** Feed one frame; returns a blink event when one ends on this frame. */
  push(t: number, score: number): BlinkEvent | null {
    if (this.closedSince === null) {
      if (score > START) {
        this.closedSince = t;
        this.partialSince = null;
        return null;
      }
      if (score > END) {
        this.partialSince ??= t;
        return null;
      }
      if (this.partialSince !== null) {
        const dur = t - this.partialSince;
        this.partialSince = null;
        if (dur >= MIN_MS && dur <= MAX_MS) return { t, complete: false };
      }
      return null;
    }
    if (score < END) {
      const dur = t - this.closedSince;
      this.closedSince = null;
      if (dur >= MIN_MS && dur <= MAX_MS) return { t, complete: true };
    }
    return null; // still closed, or a closure too long to be a blink
  }
}
