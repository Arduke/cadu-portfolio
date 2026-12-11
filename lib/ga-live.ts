/**
 * Client store for the GA4 numbers read back from /api/analytics.
 *
 * Fetches only while the contact section is near the screen and the tab is
 * visible, every 30 s. Events this tab sends (lib/analytics `track`) count at
 * once: a click shows up as server count + local clicks until GA4 catches up.
 */

import { GA_SENT_EVENT, type GaSent } from "./analytics";
import type { AnalyticsResponse } from "./ga4";

const POLL_MS = 30_000;

type Pending = { base: number; n: number };

export type LiveState = {
  report: AnalyticsResponse | null;
  /** Keyed "cta_click:<id>", "component_view:<name>", and "realtime" for all events. */
  pending: Record<string, Pending>;
};

let state: LiveState = { report: null, pending: {} };
const subs = new Set<() => void>();
let started = false;

const set = (next: LiveState) => {
  state = next;
  subs.forEach((f) => f());
};

export const subscribe = (f: () => void) => {
  subs.add(f);
  return () => subs.delete(f);
};
export const getState = () => state;
const SERVER_STATE: LiveState = { report: null, pending: {} };
export const getServerState = () => SERVER_STATE;

function serverCount(report: AnalyticsResponse | null, key: string): number {
  if (!report?.ok) return 0;
  if (key === "realtime") return report.realtime.events;
  const [event, id] = key.split(":");
  const map = event === "cta_click" ? report.clicks : event === "component_view" ? report.views : null;
  return map?.[id] ?? 0;
}

/** What to show: GA4's number, or ours if this tab sent events GA4 hasn't reported yet. */
export function count(s: LiveState, key: string): number {
  const server = serverCount(s.report, key);
  const p = s.pending[key];
  return p ? Math.max(server, p.base + p.n) : server;
}

function bump(keys: string[]) {
  const pending = { ...state.pending };
  for (const k of keys) {
    const p = pending[k];
    pending[k] = p ? { base: p.base, n: p.n + 1 } : { base: serverCount(state.report, k), n: 1 };
  }
  set({ ...state, pending });
}

function receive(report: AnalyticsResponse) {
  // Drop local counts GA4 has caught up with.
  const pending: Record<string, Pending> = {};
  for (const [k, p] of Object.entries(state.pending)) {
    if (serverCount(report, k) < p.base + p.n) pending[k] = p;
  }
  set({ report, pending });
}

/** Idempotent; called by every live widget on mount. */
export function startLive(watch: Element | null) {
  if (started || !watch) return;
  started = true;

  window.addEventListener(GA_SENT_EVENT, (e) => {
    const { event, id } = (e as CustomEvent<GaSent>).detail;
    bump(id ? ["realtime", `${event}:${id}`] : ["realtime"]);
  });

  let near = false;
  let timer = 0;
  let inflight = false;
  const tick = async () => {
    window.clearTimeout(timer);
    if (!near || document.hidden) return;
    if (!inflight) {
      inflight = true;
      try {
        receive((await fetch("/api/analytics").then((r) => r.json())) as AnalyticsResponse);
      } catch {
        /* network blip: keep the last numbers */
      }
      inflight = false;
    }
    timer = window.setTimeout(tick, POLL_MS);
  };

  new IntersectionObserver(
    ([entry]) => {
      near = entry.isIntersecting;
      if (near) tick();
      else window.clearTimeout(timer);
    },
    { rootMargin: "50% 0px" },
  ).observe(watch);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) tick();
  });
}
