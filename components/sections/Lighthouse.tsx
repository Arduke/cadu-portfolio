"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Metric } from "web-vitals";
import Decode from "@/components/Decode";
import { lighthouse } from "@/lib/content";
import { CATEGORIES, type LighthouseResponse, type Strategy } from "@/lib/lighthouse";

type Vitals = Partial<Record<"LCP" | "CLS" | "INP", Metric>>;
type Line = { id: number; text: string; tone?: "ok" | "err" | "dim" };

const tone = (score: number | null) =>
  score == null ? "text-mist" : score >= 90 ? "text-signal-hot" : score >= 50 ? "text-neon-hot" : "text-neon";
const stroke = (score: number | null) => (score == null ? "#2a1f3d" : score >= 90 ? "#05d9e8" : score >= 50 ? "#ff7aa2" : "#ff2a6d");
const rating = { good: "text-signal-hot", "needs-improvement": "text-neon-hot", poor: "text-neon" } as const;

const formatDate = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

/** Number that counts up to its value. React renders the first value only; later ones are written to the text node. */
function Score({ value }: { value: number | null }) {
  const [initial] = useState(value);
  const ref = useRef<HTMLSpanElement>(null);
  const shown = useRef(value ?? 0);

  useEffect(() => {
    const node = ref.current?.firstChild;
    if (!node) return;
    if (value == null) {
      node.nodeValue = "–";
      return;
    }
    const from = shown.current;
    if (from === value || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      shown.current = value;
      node.nodeValue = String(value);
      return;
    }
    const t0 = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - t0) / 900);
      const v = Math.round(from + (value - from) * (1 - (1 - t) ** 3));
      node.nodeValue = String(v);
      shown.current = v;
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);

  return <span ref={ref}>{initial ?? "–"}</span>;
}

/** This visit's real Core Web Vitals, via the web-vitals library (loaded when the browser is idle). */
function useVitals() {
  const [vitals, setVitals] = useState<Vitals>({});
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let cancelled = false;
    const load = () =>
      import("web-vitals").then(({ onLCP, onCLS, onINP }) => {
        if (cancelled) return;
        const set = (m: Metric) => setVitals((v) => ({ ...v, [m.name]: m }));
        onLCP(set, { reportAllChanges: true });
        onCLS(set, { reportAllChanges: true });
        onINP(set, { reportAllChanges: true });
        setReady(true);
      });
    const id =
      typeof window.requestIdleCallback === "function"
        ? window.requestIdleCallback(load, { timeout: 4000 })
        : window.setTimeout(load, 1500);
    return () => {
      cancelled = true;
      if (typeof window.cancelIdleCallback === "function") window.cancelIdleCallback(id);
      else window.clearTimeout(id);
    };
  }, []);
  return { vitals, ready };
}

const STEPS = (strategy: Strategy): [number, string][] => [
  [400, "→ PageSpeed Insights v5 · runPagespeed"],
  [1400, strategy === "mobile" ? "→ emulating a mid-range phone · slow 4G · 4× CPU slowdown" : "→ desktop profile · fast connection · no CPU throttling"],
  [3500, "… loading the page in headless Chrome"],
  [7000, "… tracing the main thread, collecting metrics"],
  [11000, "… running audits: performance, accessibility, best-practices, seo"],
  [17000, "… still going — a PSI run usually takes 15–30 s"],
];

export default function Lighthouse() {
  const sectionRef = useRef<HTMLElement>(null);
  const [strategy, setStrategy] = useState<Strategy>("mobile");
  const [reports, setReports] = useState<Partial<Record<Strategy, LighthouseResponse>>>({});
  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [lines, setLines] = useState<Line[]>([{ id: 0, text: "$ lighthouse --strategy=mobile", tone: "dim" }]);
  const lineId = useRef(1);
  const requested = useRef(new Set<Strategy>());
  const { vitals, ready } = useVitals();

  const print = useCallback((text: string, t?: Line["tone"]) => {
    setLines((l) => [...l, { id: lineId.current++, text, tone: t }].slice(-14));
  }, []);

  const load = useCallback(
    async (s: Strategy, fresh = false) => {
      const t0 = performance.now();
      let data: LighthouseResponse;
      try {
        const res = await fetch(`/api/lighthouse?strategy=${s}${fresh ? "&fresh=1" : ""}`, fresh ? { cache: "no-store" } : undefined);
        data = (await res.json()) as LighthouseResponse;
      } catch {
        data = { ok: false, code: "upstream", error: "network error" };
      }
      setReports((r) => (fresh || !r[s] || !r[s]?.ok ? { ...r, [s]: data } : r));
      const secs = ((performance.now() - t0) / 1000).toFixed(1);
      if (data.ok) {
        const sum = CATEGORIES.map((c) => `${c.short.toLowerCase()} ${data.scores[c.id] ?? "–"}`).join(" · ");
        if (fresh) print(data.cached ? `✓ reused a run from the last 5 min · ${sum}` : `✓ done in ${secs} s · ${sum}`, "ok");
        else print(`← report from ${formatDate(data.fetchTime)} (cached 24 h) · ${sum}`, "ok");
      } else {
        print(`✗ ${data.error}`, "err");
        print(`→ showing ${lighthouse.baseline.source}`, "dim");
      }
      return data;
    },
    [print],
  );

  // Fetch the cached report as the section approaches, never on page load.
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting && !requested.current.has("mobile")) {
          requested.current.add("mobile");
          void load("mobile");
          io.disconnect();
        }
      },
      { rootMargin: "50% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [load]);

  const pick = (s: Strategy) => {
    setStrategy(s);
    if (!requested.current.has(s)) {
      requested.current.add(s);
      print(`$ lighthouse --strategy=${s}`, "dim");
      void load(s);
    }
  };

  const runNow = async () => {
    if (running) return;
    setRunning(true);
    setElapsed(0);
    print(`$ curl /api/lighthouse?strategy=${strategy}&fresh=1`, "dim");
    const t0 = performance.now();
    const timers = STEPS(strategy).map(([ms, text]) => window.setTimeout(() => print(text), ms));
    const tick = window.setInterval(() => setElapsed((performance.now() - t0) / 1000), 100);
    await load(strategy, true);
    timers.forEach(window.clearTimeout);
    window.clearInterval(tick);
    setRunning(false);
  };

  const report = reports[strategy];
  const live = report?.ok ? report : null;
  const scores = live ? live.scores : lighthouse.baseline[strategy];
  const source = live
    ? `PageSpeed Insights · lighthouse ${live.lighthouseVersion} · ${formatDate(live.fetchTime)}`
    : `${lighthouse.baseline.source} · ${lighthouse.baseline.date}`;

  const vital = (name: "LCP" | "CLS" | "INP", fmt: (v: number) => string, budget: string, empty: string) => {
    const m = vitals[name];
    // No layout shift reported yet means the score so far is a clean 0.
    const zero = !m && ready && name === "CLS";
    return (
      <div className="min-w-0">
        <dt className="font-mono text-[11px] tracking-wider text-mist md:text-xs">{name}</dt>
        <dd className={`font-mono text-lg md:text-2xl ${m ? rating[m.rating] : zero ? rating.good : "text-mist"}`}>
          {m ? fmt(m.value) : zero ? fmt(0) : empty}
        </dd>
        <dd className="font-mono text-[10px] text-mist md:text-[11px]">{m ? m.rating.replace("-", " ") : zero ? "good" : budget}</dd>
      </div>
    );
  };

  return (
    <section
      ref={sectionRef}
      data-section="lighthouse"
      className="relative z-10 h-svh overflow-hidden px-6 pt-[8svh] md:px-12 md:pt-[10svh] lg:px-20"
    >
      <div data-lh-reveal="head">
        <p className="eyebrow mb-3 md:mb-4">{"// 04 — live audit"}</p>
        <h2 className="type-heading max-w-[16ch] text-[clamp(2rem,5vw,4.5rem)]">
          <Decode text={lighthouse.title} />
        </h2>
        <p className="mt-4 hidden max-w-[58ch] text-base leading-relaxed text-mist md:block">{lighthouse.body}</p>
      </div>

      <div className="mt-5 grid gap-6 md:mt-10 md:grid-cols-[1.15fr_1fr] md:gap-14">
        <div>
          <div data-lh-reveal="meta" className="flex flex-wrap items-center gap-x-4 gap-y-2 font-mono text-[11px] uppercase tracking-wider md:text-xs">
            <div role="group" aria-label="Device" className="chamfer flex border border-line">
              {(["mobile", "desktop"] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  aria-pressed={strategy === s}
                  data-track={`lighthouse_${s}`}
                  onClick={() => pick(s)}
                  className={`px-3 py-1.5 transition-colors ${strategy === s ? "bg-signal text-ink" : "text-mist hover:text-paper"}`}
                >
                  {s}
                </button>
              ))}
            </div>
            <p className="normal-case tracking-normal text-mist">{source}</p>
          </div>

          <ul className="mt-5 grid max-w-[600px] grid-cols-4 gap-3 md:mt-8 md:gap-7">
            {CATEGORIES.map((c) => {
              const s = scores[c.id];
              return (
                <li key={c.id} className="text-center">
                  <div className="@container relative aspect-square">
                    {/* The thread draws a ring around this box. */}
                    <div data-anchor="gauge" className="absolute inset-0" />
                    <div data-gauge className="absolute inset-0">
                      <svg viewBox="0 0 100 100" aria-hidden="true" className="absolute inset-0 size-full -rotate-90">
                        <circle cx="50" cy="50" r="40" fill="none" stroke="#2a1f3d" strokeWidth="5" />
                        <circle
                          cx="50"
                          cy="50"
                          r="40"
                          fill="none"
                          stroke={stroke(s)}
                          strokeWidth="5"
                          strokeLinecap="round"
                          pathLength={100}
                          strokeDasharray={`${s ?? 0} 100`}
                        />
                      </svg>
                      <span className={`absolute inset-0 flex items-center justify-center font-mono text-[27cqi] ${tone(s)}`}>
                        <span className="sr-only">{c.label} score: </span>
                        <Score value={s} />
                      </span>
                    </div>
                  </div>
                  <p className="mt-2 font-mono text-[10px] uppercase tracking-wider text-mist md:mt-3 md:text-xs">
                    <span className="md:hidden">{c.short}</span>
                    <span className="hidden md:inline">{c.label}</span>
                  </p>
                </li>
              );
            })}
          </ul>
        </div>

        <div data-lh-reveal="side" className="flex min-w-0 flex-col gap-4 md:gap-6">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-signal md:text-xs">your visit · web vitals</p>
            <dl className="mt-2 grid grid-cols-3 gap-4 border-y border-line py-3">
              {vital("LCP", (v) => `${(v / 1000).toFixed(2)} s`, "good ≤ 2.5 s", "…")}
              {vital("CLS", (v) => v.toFixed(3), "good ≤ 0.1", "…")}
              {vital("INP", (v) => `${Math.round(v)} ms`, "click anything", "—")}
            </dl>
          </div>

          <div className="min-w-0">
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                data-track="lighthouse_run_now"
                onClick={runNow}
                disabled={running}
                aria-busy={running}
                className="chamfer glitch-hover border border-neon/70 bg-neon/10 px-4 py-2 font-mono text-[12px] uppercase tracking-wider text-neon-hot transition-colors hover:bg-neon hover:text-ink disabled:cursor-wait disabled:opacity-60 disabled:hover:bg-neon/10 disabled:hover:text-neon-hot"
              >
                {running ? "running…" : "▶ run now"}
              </button>
              <span className="font-mono text-[11px] tabular-nums text-mist md:text-xs">{running ? `${elapsed.toFixed(1)} s` : ""}</span>
            </div>
            <div
              role="log"
              aria-live="polite"
              aria-label="Lighthouse run log"
              data-lenis-prevent
              className="chamfer mt-3 flex h-[6.5rem] flex-col justify-end overflow-hidden border border-line bg-panel/80 px-3 py-2 font-mono text-[10.5px] leading-relaxed md:h-[11rem] md:text-xs"
            >
              {lines.map((l) => (
                <p
                  key={l.id}
                  className={`truncate ${l.tone === "ok" ? "text-signal-hot" : l.tone === "err" ? "text-neon" : l.tone === "dim" ? "text-mist" : "text-paper/85"}`}
                >
                  {l.text}
                </p>
              ))}
              {running && <p className="text-signal motion-safe:animate-pulse">█</p>}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
