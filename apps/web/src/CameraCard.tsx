import { Camera, CameraOff, PictureInPicture2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Card } from "./components";
import { useI18n } from "./i18n";

type DocPiP = { requestWindow(o: { width: number; height: number }): Promise<Window>; window: Window | null };
const docPiP = (window as unknown as { documentPictureInPicture?: DocPiP }).documentPictureInPicture;

/**
 * Camera preview. The MediaPipe worker pipeline (docs/sensing.md) attaches to this stream next.
 * Background test 2026-12-05: frames stop (0 fps) when the tab is hidden, so PiP is offered up front.
 */
export function CameraCard() {
  const { t } = useI18n();
  const video = useRef<HTMLVideoElement>(null);
  const home = useRef<HTMLDivElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [denied, setDenied] = useState(false);

  useEffect(() => () => stream?.getTracks().forEach((tr) => tr.stop()), [stream]);

  const start = async () => {
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480, frameRate: 30 } });
      setDenied(false);
      setStream(s);
      if (video.current) {
        video.current.srcObject = s;
        await video.current.play();
      }
    } catch {
      setDenied(true);
    }
  };
  const stop = () => {
    stream?.getTracks().forEach((tr) => tr.stop());
    setStream(null);
  };
  const openPiP = async () => {
    if (!docPiP || !video.current) return;
    const w = await docPiP.requestWindow({ width: 260, height: 200 });
    w.document.body.style.cssText = "margin:0;background:#0f172a";
    w.document.body.append(video.current);
    w.addEventListener("pagehide", () => video.current && home.current?.append(video.current));
  };

  return (
    <Card title={t.cameraTitle}>
      <div ref={home} className="relative aspect-video overflow-hidden rounded-lg bg-slate-100 dark:bg-slate-800">
        <video
          ref={video}
          muted
          playsInline
          className={`h-full w-full -scale-x-100 object-cover ${stream ? "" : "hidden"}`}
          aria-label={t.cameraTitle}
        />
        {!stream && (
          <p className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-slate-600 dark:text-slate-400">
            {denied ? t.cameraDenied : t.cameraIdle}
          </p>
        )}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {stream ? (
          <button
            onClick={stop}
            className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-slate-300 px-4 text-sm hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            <CameraOff size={16} aria-hidden /> {t.cameraStop}
          </button>
        ) : (
          <button
            onClick={start}
            className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-accent px-4 text-sm font-medium text-white hover:bg-accent-hover"
          >
            <Camera size={16} aria-hidden /> {t.cameraStart}
          </button>
        )}
        {stream && docPiP && (
          <button
            onClick={openPiP}
            className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-slate-300 px-4 text-sm hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            <PictureInPicture2 size={16} aria-hidden /> {t.pipOpen}
          </button>
        )}
      </div>
      <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">{t.cameraBackground}</p>
    </Card>
  );
}
