import { Activity, Coffee, Eye, HeartPulse, Send, ShieldCheck, Timer } from "lucide-react";
import { useEffect, useState } from "react";
import { api, setToken, type Summary } from "./api";
import { CameraCard } from "./CameraCard";
import { Card, HourlyChart, MetricTile, NudgeCard, postureTone, TrendLine, type Nudge } from "./components";
import { useI18n } from "./i18n";

const fmt = (n: number | null | undefined, digits = 0) => (n == null ? "–" : Number(n).toFixed(digits));

export function Login({ onLogin }: { onLogin: () => void }) {
  const { t } = useI18n();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const login = async (email: string) => {
    setBusy(email);
    setError(null);
    try {
      const r = await api<{ access_token: string; user_id: string }>("/auth/dev-login", {
        method: "POST",
        body: JSON.stringify({ email }),
      });
      setToken(r.access_token, r.user_id);
      onLogin();
    } catch (e) {
      setError(String((e as Error).message));
    } finally {
      setBusy(null);
    }
  };
  const personas = [
    ["elif@demo.desktwin.test", t.personaElif],
    ["murat@demo.desktwin.test", t.personaMurat],
  ];
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-6 p-6">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">DeskTwin</h1>
        <p className="mt-2 text-slate-600 dark:text-slate-400">{t.appTagline}</p>
      </div>
      <Card title={t.signInTitle}>
        <p className="mb-4 text-sm text-slate-600 dark:text-slate-400">{t.signInBody}</p>
        <div className="flex flex-col gap-2">
          {personas.map(([email, label]) => (
            <button
              key={email}
              onClick={() => login(email)}
              disabled={busy !== null}
              className="min-h-11 rounded-lg border border-slate-300 px-4 py-2.5 text-left text-sm transition-colors hover:border-accent hover:bg-teal-50 disabled:opacity-60 dark:border-slate-700 dark:hover:bg-slate-800"
            >
              {busy === email ? t.loading : label}
            </button>
          ))}
        </div>
        {error && (
          <p role="alert" className="mt-3 text-sm text-poor">
            {t.error}: {error}
          </p>
        )}
      </Card>
      <p className="flex items-center gap-2 text-sm text-slate-500">
        <ShieldCheck size={16} aria-hidden /> {t.privacyLine}
      </p>
    </main>
  );
}

export function Today() {
  const { t, lang } = useI18n();
  const [data, setData] = useState<Summary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [nudge, setNudge] = useState<Nudge | null>(null);

  useEffect(() => {
    const load = () => api<Summary>("/summary/today").then(setData, (e) => setError(String(e.message)));
    load();
    addEventListener("dt:minutes", load); // the outbox fires this after each accepted upload
    return () => removeEventListener("dt:minutes", load);
  }, []);

  if (error) return <p role="alert" className="text-poor">{t.error}: {error}</p>;
  if (!data) return <p className="text-slate-500">{t.loading}</p>;

  const d = data.today;
  const inMeet = data.meetings.find((m) => m.in_meeting);
  const outMeet = data.meetings.find((m) => !m.in_meeting);
  // shortcut: preview uses fixed copy from the guideline corpus; real nudges come from POST /nudges/evaluate.
  const preview: Nudge = {
    message:
      lang === "tr"
        ? "Sandalyeye yaslanın, omuzlarınızı gevşetin ve başınızı omuzlarınızın üzerine geri getirin."
        : "Sit back against the chair, relax your shoulders and bring your head back over your shoulders.",
    why:
      lang === "tr"
        ? "Son 25 dakikanın 18'inde duruşunuz kalibrasyon aralığınızın dışındaydı."
        : "Your posture was outside your calibrated range for 18 of the last 25 minutes.",
    sourceUrl: "https://osha.europa.eu/en/themes/musculoskeletal-disorders",
    sourceOrg: "EU-OSHA",
  };

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{t.today}</h1>
          {d && (
            <p className="tabular text-sm text-slate-500">
              {t.screenTime}: {Math.floor(d.screen_minutes / 60)}h {d.screen_minutes % 60}m
            </p>
          )}
        </div>
        <button
          onClick={() => setNudge(preview)}
          className="min-h-11 rounded-lg border border-slate-300 px-4 text-sm hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
        >
          {t.previewNudge}
        </button>
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <CameraCard />
        <div className="flex flex-col gap-6">
          {!d && <Card><p className="text-sm text-slate-600 dark:text-slate-400">{t.noDataToday}</p></Card>}
          {d && (
            <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
              <MetricTile
                label={t.postureInRange}
                value={fmt(d.posture_ok_pct)}
                unit="%"
                tone={postureTone(d.posture_ok_pct)}
                icon={<Activity size={16} />}
              />
              <MetricTile label={t.blinkRate} value={fmt(d.blink_rate_avg, 1)} unit={t.perMin} icon={<Eye size={16} />} />
              <MetricTile
                label={t.pulse}
                value={d.pulse_bpm_avg == null ? t.pulseNone : fmt(d.pulse_bpm_avg)}
                unit={d.pulse_bpm_avg == null ? undefined : "bpm"}
                note={t.pulseNote}
                icon={<HeartPulse size={16} />}
              />
              <MetricTile
                label={t.breaks}
                value={String(d.breaks_taken)}
                note={`${t.longestSession}: ${fmt(d.longest_session_min)} ${t.min}`}
                icon={<Coffee size={16} />}
              />
            </div>
          )}
          {data.hourly.length > 0 && (
            <Card title={t.hourlyTitle}>
              <HourlyChart hours={data.hourly} />
            </Card>
          )}
          <div className="grid gap-6 md:grid-cols-2">
            <Card title={t.meetingsTitle}>
              <dl className="flex flex-col gap-3">
                {[
                  [t.inMeetings, inMeet],
                  [t.outsideMeetings, outMeet],
                ].map(([label, m]) => {
                  const row = m as (typeof data.meetings)[number] | undefined;
                  return (
                    <div key={label as string}>
                      <div className="flex justify-between text-sm">
                        <dt>{label as string}</dt>
                        <dd className="tabular font-medium">{fmt(row?.posture_ok_pct)}%</dd>
                      </div>
                      <div className="mt-1 h-2 rounded-full bg-slate-100 dark:bg-slate-800">
                        <div
                          className="h-2 rounded-full bg-accent"
                          style={{ width: `${row?.posture_ok_pct ?? 0}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </dl>
            </Card>
            <Card title={t.trendTitle}>
              <TrendLine points={data.daily.map((x) => ({ day: x.day, value: x.posture_ok_pct }))} />
              <p className="mt-1 flex items-center gap-1 text-xs text-slate-500">
                <Timer size={12} aria-hidden /> {data.daily.length} {t.days} · {t.trendTarget}
              </p>
            </Card>
          </div>
        </div>
      </div>
      {nudge && <NudgeCard nudge={nudge} onClose={() => setNudge(null)} />}
    </div>
  );
}

export function Ask() {
  const { t } = useI18n();
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <h1 className="text-2xl font-semibold tracking-tight">{t.askTitle}</h1>
      <p className="text-slate-600 dark:text-slate-400">{t.askBody}</p>
      <Card>
        <p className="text-sm text-slate-500">{t.askSoon}</p>
      </Card>
      <form className="flex gap-2" onSubmit={(e) => e.preventDefault()}>
        <label htmlFor="ask" className="sr-only">
          {t.askTitle}
        </label>
        <input
          id="ask"
          disabled
          placeholder={t.askPlaceholder}
          className="min-h-11 flex-1 rounded-lg border border-slate-300 bg-white px-3 text-sm disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900"
        />
        <button
          disabled
          className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-accent px-4 text-sm font-medium text-white disabled:opacity-50"
        >
          <Send size={16} aria-hidden /> {t.askSend}
        </button>
      </form>
    </div>
  );
}

export function Privacy() {
  const { t } = useI18n();
  const [consents, setConsents] = useState<{ purpose: string; granted: boolean }[]>([]);
  useEffect(() => {
    api<{ purpose: string; granted: boolean }[]>("/consents").then(setConsents, () => {});
  }, []);
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <h1 className="text-2xl font-semibold tracking-tight">{t.privacyTitle}</h1>
      <Card>
        <ul className="flex flex-col gap-3 text-sm">
          <li>{t.privacyLeaves}</li>
          <li>{t.privacyStays}</li>
          <li>{t.privacyNoEmotion}</li>
        </ul>
      </Card>
      <Card title={t.consents}>
        <ul className="divide-y divide-slate-100 text-sm dark:divide-slate-800">
          {consents.map((c) => (
            <li key={c.purpose} className="flex justify-between py-2">
              <code>{c.purpose}</code>
              <span className={c.granted ? "text-ok" : "text-slate-500"}>{c.granted ? t.granted : t.notGranted}</span>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
