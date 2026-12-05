import { ExternalLink, Info, X } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useI18n } from "./i18n";

export function Card({ title, children, className = "" }: { title?: string; children: ReactNode; className?: string }) {
  return (
    <section
      className={`rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 ${className}`}
    >
      {title && <h2 className="mb-3 text-sm font-medium text-slate-600 dark:text-slate-400">{title}</h2>}
      {children}
    </section>
  );
}

type Tone = "ok" | "drift" | "poor" | "neutral";
const toneText: Record<Tone, string> = {
  ok: "text-ok",
  drift: "text-drift",
  poor: "text-poor",
  neutral: "text-slate-900 dark:text-slate-100",
};

export const postureTone = (pct: number | null | undefined): Tone =>
  pct == null ? "neutral" : pct >= 70 ? "ok" : pct >= 50 ? "drift" : "poor";

export function MetricTile(props: {
  label: string;
  value: string;
  unit?: string;
  note?: string;
  tone?: Tone;
  icon: ReactNode;
}) {
  const { label, value, unit, note, tone = "neutral", icon } = props;
  return (
    <Card>
      <div className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-400">
        <span aria-hidden className="text-slate-400">
          {icon}
        </span>
        {label}
      </div>
      <p className={`tabular mt-2 text-3xl font-semibold ${toneText[tone]}`}>
        {value}
        {unit && <span className="ml-1 text-base font-normal text-slate-500">{unit}</span>}
      </p>
      {note && <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{note}</p>}
    </Card>
  );
}

/** Stacked bars: minutes in range vs drift per hour. Colour plus a legend and labels, never colour alone. */
export function HourlyChart({ hours }: { hours: { hour: number; minutes_ok: number; minutes_drift: number }[] }) {
  const { t } = useI18n();
  const max = Math.max(60, ...hours.map((h) => h.minutes_ok + h.minutes_drift));
  return (
    <figure>
      <div className="flex h-36 items-end gap-1.5" role="img" aria-label={t.hourlyTitle}>
        {hours.map((h) => (
          <div key={h.hour} className="flex flex-1 flex-col items-center gap-1">
            <div className="flex w-full flex-col-reverse overflow-hidden rounded-sm" style={{ height: 112 }}>
              <div className="bg-ok/80" style={{ height: `${(h.minutes_ok / max) * 100}%` }} />
              <div className="bg-drift/70" style={{ height: `${(h.minutes_drift / max) * 100}%` }} />
            </div>
            <span className="tabular text-[11px] text-slate-500">{h.hour}</span>
          </div>
        ))}
      </div>
      <figcaption className="mt-3 flex gap-4 text-xs text-slate-600 dark:text-slate-400">
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm bg-ok/80" /> {t.hourlyOk}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm bg-drift/70" /> {t.hourlyDrift}
        </span>
      </figcaption>
    </figure>
  );
}

/** 14-day posture-in-range sparkline with the latest value labelled. */
export function TrendLine({ points }: { points: { day: string; value: number | null }[] }) {
  const vals = points.filter((p) => p.value != null) as { day: string; value: number }[];
  if (vals.length < 2) return null;
  const w = 320,
    h = 80,
    pad = 6;
  const x = (i: number) => pad + (i / (vals.length - 1)) * (w - 2 * pad);
  const y = (v: number) => h - pad - (v / 100) * (h - 2 * pad);
  const d = vals.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(" ");
  const last = vals[vals.length - 1];
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-20 w-full" role="img" aria-label={`${last.value}% (${last.day})`}>
      <line x1={pad} x2={w - pad} y1={y(70)} y2={y(70)} className="stroke-slate-300 dark:stroke-slate-700" strokeDasharray="3 3" />
      <path d={d} fill="none" className="stroke-accent" strokeWidth={2} strokeLinejoin="round" />
      <circle cx={x(vals.length - 1)} cy={y(last.value)} r={3.5} className="fill-accent" />
    </svg>
  );
}

export type Nudge = { message: string; why: string; sourceUrl: string; sourceOrg: string };

/** One nudge, one action, under 10 s (docs/design.md §12.2). Slides in at a corner, never a modal. */
export function NudgeCard({ nudge, onClose }: { nudge: Nudge; onClose: (outcome: string) => void }) {
  const { t } = useI18n();
  const [showWhy, setShowWhy] = useState(false);
  return (
    <aside
      role="status"
      aria-live="polite"
      className="animate-slide-in fixed right-4 bottom-4 z-50 w-[min(24rem,calc(100vw-2rem))] rounded-xl border border-slate-200 bg-white p-4 shadow-lg dark:border-slate-700 dark:bg-slate-900"
    >
      <div className="flex items-start justify-between gap-3">
        <p className="font-medium">{nudge.message}</p>
        <button
          onClick={() => onClose("dismissed")}
          aria-label={t.nudgeLater}
          className="-m-2 rounded-md p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <X size={18} />
        </button>
      </div>
      <button
        onClick={() => setShowWhy((v) => !v)}
        aria-expanded={showWhy}
        className="mt-2 flex items-center gap-1 text-sm text-accent hover:underline"
      >
        <Info size={14} aria-hidden /> {t.nudgeWhy}
      </button>
      {showWhy && (
        <div className="mt-2 rounded-lg bg-slate-50 p-3 text-sm text-slate-700 dark:bg-slate-800 dark:text-slate-300">
          <p>{nudge.why}</p>
          <a
            href={nudge.sourceUrl}
            target="_blank"
            rel="noreferrer"
            className="mt-1 inline-flex items-center gap-1 text-accent hover:underline"
          >
            {t.nudgeSource}: {nudge.sourceOrg} <ExternalLink size={12} aria-hidden />
          </a>
        </div>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          onClick={() => onClose("accepted")}
          className="min-h-11 rounded-lg bg-accent px-4 text-sm font-medium text-white transition-colors hover:bg-accent-hover"
        >
          {t.nudgeDo}
        </button>
        <button
          onClick={() => onClose("snoozed")}
          className="min-h-11 rounded-lg border border-slate-300 px-4 text-sm transition-colors hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
        >
          {t.nudgeSnooze}
        </button>
      </div>
    </aside>
  );
}
