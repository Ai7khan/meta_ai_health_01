// POS rPPG (Wang et al. 2017), docs/sensing.md §5. Pure functions: no DOM, unit-tested in pos.test.ts.

export type RgbSample = { t: number; r: number; g: number; b: number }; // t in ms
export const FS = 30;

export const mean = (a: ArrayLike<number>) => {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i];
  return a.length ? s / a.length : 0;
};
export const std = (a: ArrayLike<number>) => {
  const m = mean(a);
  let s = 0;
  for (let i = 0; i < a.length; i++) s += (a[i] - m) ** 2;
  return a.length ? Math.sqrt(s / a.length) : 0;
};
export const median = (a: number[]) => {
  if (!a.length) return NaN;
  const s = [...a].sort((x, y) => x - y);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/** Linear resample to FS Hz using the real frame timestamps (not an assumed fps). */
export function resample(samples: RgbSample[]): { r: Float64Array; g: Float64Array; b: Float64Array } {
  const t0 = samples[0].t,
    t1 = samples[samples.length - 1].t;
  const n = Math.floor(((t1 - t0) / 1000) * FS) + 1;
  const r = new Float64Array(n),
    g = new Float64Array(n),
    b = new Float64Array(n);
  let j = 0;
  for (let i = 0; i < n; i++) {
    const t = t0 + (i * 1000) / FS;
    while (j < samples.length - 2 && samples[j + 1].t < t) j++;
    const a = samples[j],
      c = samples[j + 1];
    const f = c.t === a.t ? 0 : Math.min(1, Math.max(0, (t - a.t) / (c.t - a.t)));
    r[i] = a.r + f * (c.r - a.r);
    g[i] = a.g + f * (c.g - a.g);
    b[i] = a.b + f * (c.b - a.b);
  }
  return { r, g, b };
}

/** POS projection with 1.6 s sliding windows, overlap-added. */
export function pos(r: Float64Array, g: Float64Array, b: Float64Array, win = 48): Float64Array {
  const n = r.length,
    h = new Float64Array(n);
  for (let s = 0; s + win <= n; s++) {
    const mr = mean(r.subarray(s, s + win)),
      mg = mean(g.subarray(s, s + win)),
      mb = mean(b.subarray(s, s + win));
    if (!mr || !mg || !mb) continue;
    const s1 = new Float64Array(win),
      s2 = new Float64Array(win);
    for (let k = 0; k < win; k++) {
      const rn = r[s + k] / mr,
        gn = g[s + k] / mg,
        bn = b[s + k] / mb;
      s1[k] = gn - bn;
      s2[k] = -2 * rn + gn + bn;
    }
    const sd2 = std(s2);
    const alpha = sd2 ? std(s1) / sd2 : 0;
    const hw = new Float64Array(win);
    for (let k = 0; k < win; k++) hw[k] = s1[k] + alpha * s2[k];
    const m = mean(hw);
    for (let k = 0; k < win; k++) h[s + k] += hw[k] - m;
  }
  return h;
}

/** RBJ biquad (2nd order) applied forward then backward = zero-phase. */
function biquad(x: Float64Array, kind: "lp" | "hp", f0: number): Float64Array {
  const w = (2 * Math.PI * f0) / FS,
    cw = Math.cos(w),
    alpha = Math.sin(w) / (2 * Math.SQRT1_2);
  const b0 = kind === "lp" ? (1 - cw) / 2 : (1 + cw) / 2;
  const b1 = kind === "lp" ? 1 - cw : -(1 + cw);
  const a0 = 1 + alpha,
    a1 = -2 * cw,
    a2 = 1 - alpha;
  const run = (inp: Float64Array) => {
    const y = new Float64Array(inp.length);
    let x1 = 0,
      x2 = 0,
      y1 = 0,
      y2 = 0;
    for (let i = 0; i < inp.length; i++) {
      const v = (b0 * inp[i] + b1 * x1 + b0 * x2 - a1 * y1 - a2 * y2) / a0;
      x2 = x1;
      x1 = inp[i];
      y2 = y1;
      y1 = v;
      y[i] = v;
    }
    return y;
  };
  return run(run(x).reverse()).reverse();
}

export const bandpass = (x: Float64Array, lo = 0.7, hi = 3.5) => biquad(biquad(x, "hp", lo), "lp", hi);

/** Power spectrum via radix-2 FFT of the Hann-windowed, zero-padded signal. */
export function powerSpectrum(x: Float64Array, nfft = 2048): Float64Array {
  const re = new Float64Array(nfft),
    im = new Float64Array(nfft);
  const n = Math.min(x.length, nfft);
  for (let i = 0; i < n; i++) re[i] = x[i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1)));
  for (let i = 1, j = 0; i < nfft; i++) {
    let bit = nfft >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) [re[i], re[j]] = [re[j], re[i]];
  }
  for (let len = 2; len <= nfft; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    for (let i = 0; i < nfft; i += len)
      for (let k = 0; k < len / 2; k++) {
        const wr = Math.cos(ang * k),
          wi = Math.sin(ang * k);
        const ur = re[i + k],
          ui = im[i + k];
        const vr = re[i + k + len / 2] * wr - im[i + k + len / 2] * wi;
        const vi = re[i + k + len / 2] * wi + im[i + k + len / 2] * wr;
        re[i + k] = ur + vr;
        im[i + k] = ui + vi;
        re[i + k + len / 2] = ur - vr;
        im[i + k + len / 2] = ui - vi;
      }
  }
  const p = new Float64Array(nfft / 2);
  for (let i = 0; i < p.length; i++) p[i] = re[i] ** 2 + im[i] ** 2;
  return p;
}

/** BPM + spectral SNR (dB) from ≥ 10 s of mean-RGB samples. Returns null if too little data. */
export function estimatePulse(samples: RgbSample[], nfft = 2048): { bpm: number; snrDb: number } | null {
  if (samples.length < 2 || samples[samples.length - 1].t - samples[0].t < 10_000) return null;
  const { r, g, b } = resample(samples);
  const sig = bandpass(pos(r, g, b));
  const p = powerSpectrum(sig.subarray(Math.floor(FS * 0.5)), nfft); // skip the filter's edge transient
  const hz = (i: number) => (i * FS) / nfft;
  const lo = Math.ceil((0.7 * nfft) / FS),
    hi = Math.floor((3.5 * nfft) / FS);
  let peak = lo;
  for (let i = lo; i <= hi; i++) if (p[i] > p[peak]) peak = i;
  const f = hz(peak);
  let signal = 0,
    noise = 0;
  for (let i = lo; i <= hi; i++) {
    const near = Math.abs(hz(i) - f) <= 0.1 || Math.abs(hz(i) - 2 * f) <= 0.1;
    if (near) signal += p[i];
    else noise += p[i];
  }
  return { bpm: f * 60, snrDb: 10 * Math.log10(signal / Math.max(noise, 1e-12)) };
}
