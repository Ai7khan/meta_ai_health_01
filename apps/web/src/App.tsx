import { useEffect, useState } from "react";

type Ready = { status: string; checks?: Record<string, string> };

export default function App() {
  const [ready, setReady] = useState<Ready | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/v1/readyz")
      .then((r) => r.json())
      .then(setReady)
      .catch((e: unknown) => setError(String(e)));
  }, []);

  return (
    <main className="min-h-screen bg-slate-50 p-8 text-slate-900">
      <h1 className="text-3xl font-semibold">DeskTwin</h1>
      <p className="mt-2 text-slate-600">No video or images leave this device.</p>

      <section className="mt-8 max-w-md rounded-lg border border-slate-200 bg-white p-4" aria-live="polite">
        <h2 className="font-medium">Backend</h2>
        {error && <p className="text-orange-700">Unreachable: {error}</p>}
        {!error && !ready && <p className="text-slate-500">Checking…</p>}
        {ready && (
          <ul className="mt-2 space-y-1 text-sm">
            <li>status: {ready.status}</li>
            {Object.entries(ready.checks ?? {}).map(([name, value]) => (
              <li key={name}>
                {name}: {value}
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
