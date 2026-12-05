// shortcut: token in localStorage is fine for dev-login demo accounts; real OIDC moves it to memory + refresh cookie.
const TOKEN_KEY = "dt.token";

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const getUserId = () => localStorage.getItem("dt.uid");
export const setToken = (t: string | null, userId?: string) => {
  if (t) {
    localStorage.setItem(TOKEN_KEY, t);
    if (userId) localStorage.setItem("dt.uid", userId);
  } else localStorage.removeItem(TOKEN_KEY);
};

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getToken();
  const res = await fetch(`/api/v1${path}`, {
    ...init,
    headers: {
      "content-type": "application/json",
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...init.headers,
    },
  });
  if (res.status === 401) setToken(null);
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new ApiError(res.status, body.title ?? res.statusText);
  }
  return res.json() as Promise<T>;
}

export type DaySummary = {
  day: string;
  screen_minutes: number;
  posture_ok_pct: number | null;
  drift_minutes: number;
  blink_rate_avg: number | null;
  pulse_bpm_avg: number | null;
  breaks_taken: number;
  longest_session_min: number | null;
};

export type Summary = {
  user: { display_name: string | null; email: string } | null;
  today: DaySummary | null;
  daily: DaySummary[];
  hourly: { hour: number; minutes_ok: number; minutes_drift: number }[];
  meetings: { in_meeting: boolean; posture_ok_pct: number | null; minutes: number }[];
};
