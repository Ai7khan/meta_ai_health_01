import { Camera, CameraOff, Crosshair, PictureInPicture2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { api } from "./api";
import { Card } from "./components";
import { useI18n } from "./i18n";
import { SensingEngine, type Live } from "./sensing/engine";
import type { Calibration } from "./sensing/posture";
import { ensureDevice, Outbox } from "./sensing/session";

type DocPiP = { requestWindow(o: { width: number; height: number }): Promise<Window>; window: Window | null };
const docPiP = (window as unknown as { documentPictureInPicture?: DocPiP }).documentPictureInPicture;
const DEBUG = new URLSearchParams(location.search).has("debug");

type Phase = "consent" | "idle" | "loading" | "running";
const btn = "inline-flex min-h-11 items-center gap-2 rounded-lg px-4 text-sm transition-colors";
const btnPrimary = `${btn} bg-accent font-medium text-white hover:bg-accent-hover disabled:opacity-60`;
const btnSecondary = `${btn} border border-slate-300 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800`;

/**
 * Live sensing: consent → camera → on-device models → calibration → one row per minute to the server.
 * Background test 2026-12-05: frames stop (0 fps) in a hidden tab, so the PiP window is offered up front.
 */
export function CameraCard() {
  const { t } = useI18n();
  const video = useRef<HTMLVideoElement>(null);
  const home = useRef<HTMLDivElement>(null);
  const engine = useRef<SensingEngine | null>(null);
  const outbox = useRef(new Outbox());
  const [phase, setPhase] = useState<Phase>("idle");
  const [consent, setConsent] = useState({ physical: false, health: false });
  const [error, setError] = useState<string | null>(null);
  const [calib, setCalib] = useState<"none" | "running" | "done">("none");
  const [live, setLive] = useState<Live | null>(null);
  const [sent, setSent] = useState(0);

  useEffect(() => {
    api<{ purpose: string; granted: boolean }[]>("/consents").then((cs) => {
      const has = (p: string) => cs.some((c) => c.purpose === p && c.granted);
      setConsent({ physical: has("sensing_physical"), health: has("sensing_health") });
      setPhase(has("sensing_physical") ? "idle" : "consent");
    }, () => setPhase("consent"));
    const ob = outbox.current;
    ob.onSent = setSent;
    const flush = () => void ob.flush();
    addEventListener("online", flush);
    document.addEventListener("visibilitychange", flush);
    return () => {
      removeEventListener("online", flush);
      document.removeEventListener("visibilitychange", flush);
      stop();
    };
  }, []);

  // Copy live engine state into React twice a second; never re-render per frame.
  useEffect(() => {
    if (phase !== "running") return;
    const id = setInterval(() => engine.current && setLive({ ...engine.current.live }), 500);
    return () => clearInterval(id);
  }, [phase]);

  const acceptConsent = async () => {
    const put = (purpose: string, granted: boolean) =>
      api(`/consents/${purpose}`, { method: "PUT", body: JSON.stringify({ granted, text_version: "v1" }) });
    await put("sensing_physical", true);
    await put("sensing_health", consent.health);
    setConsent((c) => ({ ...c, physical: true }));
    await start();
  };

  const start = async () => {
    setError(null);
    setPhase("loading");
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480, frameRate: 30 } });
      const v = video.current!;
      v.srcObject = s;
      await v.play();
      const e = new SensingEngine(v);
      e.agg.pulseAllowed = consent.health;
      e.agg.onMinute = (row) => outbox.current.add(row);
      await e.start();
      engine.current = e;
      setPhase("running");
      // Reuse this device's last calibration if there is one.
      const deviceId = await ensureDevice();
      const cal = await api<Calibration & { id: string }>(`/calibrations/latest?device_id=${deviceId}`).catch(() => null);
      if (cal) {
        e.calibration = cal;
        e.agg.calibrationId = cal.id;
        setCalib("done");
      }
    } catch (err) {
      stop();
      setError(err instanceof DOMException && err.name === "NotAllowedError" ? t.cameraDenied : String(err));
    }
  };

  const stop = () => {
    engine.current?.stop();
    engine.current = null;
    const v = video.current;
    (v?.srcObject as MediaStream | null)?.getTracks().forEach((tr) => tr.stop());
    if (v) v.srcObject = null;
    setPhase((p) => (p === "consent" ? p : "idle"));
    setLive(null);
  };

  const calibrate = async () => {
    const e = engine.current;
    if (!e) return;
    setCalib("running");
    setError(null);
    try {
      const cal = await e.calibrate();
      const saved = await api<{ id: string }>("/calibrations", {
        method: "POST",
        body: JSON.stringify({ device_id: await ensureDevice(), ...cal }),
      });
      e.agg.calibrationId = saved.id;
      setCalib("done");
    } catch (err) {
      const msg = (err as Error).message;
      setError(msg === "no_face" ? t.calibrateNoFace : msg === "unstable" ? t.calibrateUnstable : msg);
      setCalib(e.calibration ? "done" : "none");
    }
  };

  const openPiP = async () => {
    if (!docPiP || !video.current) return;
    const w = await docPiP.requestWindow({ width: 260, height: 200 });
    w.document.body.style.cssText = "margin:0;background:#0f172a";
    w.document.body.append(video.current);
    w.addEventListener("pagehide", () => video.current && home.current?.prepend(video.current));
  };

  if (phase === "consent")
    return (
      <Card title={t.consentTitle}>
        <div className="flex flex-col gap-3 text-sm">
          <label className="flex gap-3">
            <input type="checkbox" checked disabled className="mt-1 size-4 accent-teal-700" />
            <span>{t.consentPhysical}</span>
          </label>
          <label className="flex cursor-pointer gap-3">
            <input
              type="checkbox"
              checked={consent.health}
              onChange={(e) => setConsent((c) => ({ ...c, health: e.target.checked }))}
              className="mt-1 size-4 accent-teal-700"
            />
            <span>{t.consentHealth}</span>
          </label>
          <button onClick={acceptConsent} className={`${btnPrimary} self-start`}>
            <Camera size={16} aria-hidden /> {t.consentAccept}
          </button>
        </div>
      </Card>
    );

  const stateLabel = !live?.face
    ? t.stateNoFace
    : live.drift == null
      ? "–"
      : live.drift < 0.25
        ? t.stateOk
        : live.drift < 0.55
          ? t.stateDrift
          : t.statePoor;
  const stateColor = !live?.face || live.drift == null ? "bg-slate-400" : live.drift < 0.25 ? "bg-ok" : live.drift < 0.55 ? "bg-drift" : "bg-poor";

  return (
    <Card title={t.cameraTitle}>
      <div ref={home} className="relative aspect-video overflow-hidden rounded-lg bg-slate-100 dark:bg-slate-800">
        <video
          ref={video}
          muted
          playsInline
          className={`h-full w-full -scale-x-100 object-cover ${phase === "running" ? "" : "hidden"}`}
          aria-label={t.cameraTitle}
        />
        {phase !== "running" && (
          <p className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-slate-600 dark:text-slate-400">
            {phase === "loading" ? t.loadingModels : t.cameraIdle}
          </p>
        )}
        {calib === "running" && (
          <p className="absolute inset-x-0 bottom-0 bg-slate-900/70 p-2 text-center text-sm text-white">{t.calibrating}</p>
        )}
        {DEBUG && live && (
          <pre className="tabular absolute top-1 left-1 rounded bg-black/70 p-2 text-[11px] leading-tight text-lime-300">
            {[
              `fps ${live.fps}  face ${live.face}  shoulders ${live.shoulders}`,
              `pitch ${live.pitch?.toFixed(1)}  yaw ${live.yaw?.toFixed(1)}`,
              `scale× ${live.scaleRatio?.toFixed(3)}  drift ${live.drift?.toFixed(2)}`,
              `blinks ${live.blinks}  presence ${live.presenceS}s`,
              `bpm ${live.bpm?.toFixed(0)}  snr ${live.snrDb?.toFixed(1)}dB  ok ${live.pulseOk}`,
            ].join("\n")}
          </pre>
        )}
      </div>

      {phase === "running" && live && (
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm" aria-live="polite">
          <span className="flex items-center gap-2 font-medium">
            <span className={`size-2.5 rounded-full ${stateColor}`} aria-hidden />
            {stateLabel}
          </span>
          <span className="tabular text-slate-600 dark:text-slate-400">
            {live.blinks} {t.blinksSession}
          </span>
          <span className="tabular text-slate-600 dark:text-slate-400">
            {live.pulseOk && live.bpm ? `${live.bpm.toFixed(0)} bpm` : consent.health ? t.pulseWaiting : ""}
          </span>
          <span className="tabular text-slate-500">
            {t.minutesSent}: {sent}
          </span>
        </div>
      )}

      {phase === "running" && calib === "none" && (
        <p className="mt-3 rounded-lg bg-teal-50 p-3 text-sm text-teal-900 dark:bg-slate-800 dark:text-teal-200">
          {t.needCalibration} {t.calibrateBody}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-3 text-sm text-poor">
          {error}
        </p>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        {phase === "running" ? (
          <>
            <button onClick={calibrate} disabled={calib === "running"} className={calib === "none" ? btnPrimary : btnSecondary}>
              <Crosshair size={16} aria-hidden /> {calib === "none" ? t.calibrateStart : t.recalibrate}
            </button>
            {docPiP && (
              <button onClick={openPiP} className={btnSecondary}>
                <PictureInPicture2 size={16} aria-hidden /> {t.pipOpen}
              </button>
            )}
            <button onClick={stop} className={btnSecondary}>
              <CameraOff size={16} aria-hidden /> {t.cameraStop}
            </button>
          </>
        ) : (
          <button onClick={start} disabled={phase === "loading"} className={btnPrimary}>
            <Camera size={16} aria-hidden /> {t.cameraStart}
          </button>
        )}
      </div>
      <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">{t.cameraBackground}</p>
    </Card>
  );
}
