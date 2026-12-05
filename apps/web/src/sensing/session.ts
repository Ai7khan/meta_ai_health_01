// Device registration + minute outbox (docs/design.md §4). Batches keep one Idempotency-Key across retries.

import { api, ApiError, getUserId } from "../api";
import type { MinuteMetric } from "./aggregator";

const deviceKey = () => `dt.device.${getUserId()}`;
const outboxKey = () => `dt.outbox.${getUserId()}`;

export async function ensureDevice(force = false): Promise<string> {
  const known = localStorage.getItem(deviceKey());
  if (known && !force) return known;
  const d = await api<{ id: string }>("/devices", {
    method: "POST",
    body: JSON.stringify({ label: "Browser webcam", platform: "web" }),
  });
  localStorage.setItem(deviceKey(), d.id);
  return d.id;
}

type Batch = { key: string; rows: MinuteMetric[] };

export class Outbox {
  sent = 0;
  onSent?: (n: number) => void;
  private flushing = false;

  private load = (): Batch[] => JSON.parse(localStorage.getItem(outboxKey()) ?? "[]");
  private save = (b: Batch[]) => localStorage.setItem(outboxKey(), JSON.stringify(b.slice(-60))); // ≤ 1 h offline

  add(row: MinuteMetric) {
    const batches = this.load();
    batches.push({ key: crypto.randomUUID(), rows: [row] });
    this.save(batches);
    void this.flush();
  }

  async flush() {
    if (this.flushing || !navigator.onLine) return;
    this.flushing = true;
    try {
      for (let batches = this.load(); batches.length; batches = this.load()) {
        const b = batches[0];
        await this.send(b);
        this.save(this.load().filter((x) => x.key !== b.key));
      }
    } catch {
      // keep the batch; retried on the next minute, `online` or visibility change
    } finally {
      this.flushing = false;
    }
  }

  private async send(b: Batch, retried = false): Promise<void> {
    try {
      const device_id = await ensureDevice();
      const r = await api<{ accepted: number }>("/telemetry/minutes", {
        method: "POST",
        headers: { "Idempotency-Key": b.key },
        body: JSON.stringify({ device_id, rows: b.rows }),
      });
      this.sent += r.accepted;
      this.onSent?.(this.sent);
      window.dispatchEvent(new Event("dt:minutes"));
    } catch (e) {
      // Device gone (e.g. after a reseed): register again once, then retry with a fresh key.
      if (e instanceof ApiError && e.status === 404 && !retried) {
        await ensureDevice(true);
        return this.send({ ...b, key: crypto.randomUUID() }, true);
      }
      if (e instanceof ApiError && e.status === 422) return; // malformed rows will never succeed: drop
      throw e;
    }
  }
}
