import { LayoutDashboard, LogOut, MessageCircle, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { getToken, getUserId, setToken } from "./api";
import { useI18n } from "./i18n";
import { Ask, Login, Privacy, Today } from "./screens";

const ROUTES = { today: Today, ask: Ask, privacy: Privacy } as const;
type Route = keyof typeof ROUTES;
const currentRoute = (): Route => {
  const r = location.hash.slice(2) as Route;
  return r in ROUTES ? r : "today";
};

export default function App() {
  const { t, toggle } = useI18n();
  const [authed, setAuthed] = useState(() => !!getToken() && !!getUserId());
  const [route, setRoute] = useState<Route>(currentRoute);

  useEffect(() => {
    const onHash = () => setRoute(currentRoute());
    addEventListener("hashchange", onHash);
    return () => removeEventListener("hashchange", onHash);
  }, []);

  if (!authed) return <Login onLogin={() => setAuthed(true)} />;

  const nav: [Route, string, typeof LayoutDashboard][] = [
    ["today", t.navToday, LayoutDashboard],
    ["ask", t.navAsk, MessageCircle],
    ["privacy", t.navPrivacy, ShieldCheck],
  ];
  const Screen = ROUTES[route];

  return (
    <div className="min-h-screen md:grid md:grid-cols-[14rem_1fr]">
      <aside className="flex items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-3 md:sticky md:top-0 md:h-screen md:flex-col md:items-stretch md:justify-start md:border-r md:border-b-0 md:py-6 dark:border-slate-800 dark:bg-slate-900">
        <a href="#/today" className="text-lg font-semibold tracking-tight md:mb-6 md:px-3">
          DeskTwin
        </a>
        <nav aria-label="Main" className="flex gap-1 md:flex-col">
          {nav.map(([r, label, Icon]) => (
            <a
              key={r}
              href={`#/${r}`}
              aria-current={route === r ? "page" : undefined}
              className={`flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm transition-colors ${
                route === r
                  ? "bg-teal-50 font-medium text-accent dark:bg-slate-800 dark:text-teal-300"
                  : "text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
              }`}
            >
              <Icon size={18} aria-hidden />
              <span className="hidden sm:inline">{label}</span>
            </a>
          ))}
        </nav>
        <div className="flex gap-1 md:mt-auto md:flex-col">
          <button
            onClick={toggle}
            className="min-h-11 rounded-lg px-3 text-left text-sm text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            {t.language}
          </button>
          <button
            onClick={() => {
              setToken(null);
              setAuthed(false);
            }}
            className="flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <LogOut size={18} aria-hidden />
            <span className="hidden sm:inline">{t.signOut}</span>
          </button>
        </div>
      </aside>
      <main className="mx-auto w-full max-w-6xl p-4 md:p-8">
        <Screen />
      </main>
    </div>
  );
}
