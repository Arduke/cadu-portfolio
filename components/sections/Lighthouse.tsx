"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Metric } from "web-vitals";
import Decode from "@/components/Decode";
import { useContent } from "@/components/Content";
import Hint from "@/components/Hint";
import { type Content, LOCALES, type Lang, baseline, fmt } from "@/lib/content";
import { paintedOnLoad } from "@/lib/tour";
import { CATEGORIES, type LighthouseResponse, type Strategy } from "@/lib/lighthouse";

type Vitals = Partial<Record<"LCP" | "CLS" | "INP", Metric>>;
type Line = { id: number; text: string; tone?: "ok" | "err" | "dim" };

const tone = (score: number | null) =>
  score == null ? "text-mist" : score >= 90 ? "text-signal-hot" : score >= 50 ? "text-neon-hot" : "text-neon";
const stroke = (score: number | null) => (score == null ? "#2a1f3d" : score >= 90 ? "#05d9e8" : score >= 50 ? "#ff7aa2" : "#ff2a6d");
const rating = { good: "text-signal-hot", "needs-improvement": "text-neon-hot", poor: "text-neon" } as const;

const formatDate = (iso: string, lang: string) =>
  new Date(iso).toLocaleString(LOCALES[lang as Lang], { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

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
        onLCP((m) => paintedOnLoad(m.value) && set(m), { reportAllChanges: true });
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

const STEPS = (strategy: Strategy, t: Content["lighthouse"]["steps"]): [number, string][] => [
  [400, t.start],
  [1400, t[strategy]],
  [3500, t.load],
  [7000, t.trace],
  [11000, t.audit],
  [17000, t.wait],
];

export default function Lighthouse() {
  const { lighthouse, lang } = useContent();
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
        data = { ok: false, code: "upstream", error: lighthouse.networkError };
      }
      setReports((r) => (fresh || !r[s] || !r[s]?.ok ? { ...r, [s]: data } : r));
      const secs = ((performance.now() - t0) / 1000).toFixed(1);
      if (data.ok) {
        const sum = CATEGORIES.map((c) => `${lighthouse.categories[c.id].label.toLowerCase()} ${data.scores[c.id] ?? "–"}`).join(" · ");
        if (fresh) print(fmt(data.cached ? lighthouse.logReused : lighthouse.logDone, { s: secs, sum }), "ok");
        else print(fmt(lighthouse.logCached, { date: formatDate(data.fetchTime, lang), sum }), "ok");
      } else {
        print(`✗ ${data.error}`, "err");
        print(fmt(lighthouse.logBaseline, { source: lighthouse.baselineSource }), "dim");
      }
      return data;
    },
    [print, lighthouse, lang],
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
    const timers = STEPS(strategy, lighthouse.steps).map(([ms, text]) => window.setTimeout(() => print(text), ms));
    const tick = window.setInterval(() => setElapsed((performance.now() - t0) / 1000), 100);
    await load(strategy, true);
    timers.forEach(window.clearTimeout);
    window.clearInterval(tick);
    setRunning(false);
  };

  const report = reports[strategy];
  const live = report?.ok ? report : null;
  const scores = live ? live.scores : baseline[strategy];
  const source = live
    ? `PageSpeed Insights · ${formatDate(live.fetchTime, lang)}`
    : `${lighthouse.baselineSource} · ${baseline.date}`;

  const num = (v: number, digits: number) => v.toLocaleString(LOCALES[lang as Lang], { minimumFractionDigits: digits, maximumFractionDigits: digits });
  const vital = (name: "LCP" | "CLS" | "INP", show: (v: number) => string, empty: string) => {
    const t = lighthouse.vitals[name];
    const m = vitals[name];
    // No layout shift reported yet means the score so far is a clean 0.
    const zero = !m && ready && name === "CLS";
    return (
      <div className="min-w-0">
        <dt className="font-mono text-[11px] tracking-wider text-mist md:text-xs">
          {t.name} <span className="hidden sm:inline">({name})</span>
        </dt>
        <dd className={`font-mono text-lg md:text-2xl ${m ? rating[m.rating] : zero ? rating.good : "text-mist"}`}>
          {m ? show(m.value) : zero ? show(0) : empty}
        </dd>
        <dd className="font-mono text-[10px] text-mist md:text-[11px]">{m ? lighthouse.ratings[m.rating] : zero ? lighthouse.ratings.good : t.budget}</dd>
      </div>
    );
  };

  return (
    <section
      ref={sectionRef}
      data-section="lighthouse"
      className="relative z-10 h-svh overflow-hidden px-6 pt-[8svh] md:px-12 md:pt-[10svh] low:pt-[max(8svh,3.5rem)] lg:px-20"
    >
      <div data-lh-reveal="head">
        <p className="eyebrow mb-3 md:mb-4">{`// 04 — ${lighthouse.eyebrow}`}</p>
        <h2 className="type-heading max-w-[16ch] text-[clamp(2rem,5vw,4.5rem)] low:max-w-none low:text-[min(5vw,7.5svh)]">
          <Decode text={lighthouse.title} />
          <Hint id="lighthouse" text={lighthouse.hint} side="bottom" />
        </h2>
        <p className="mt-4 hidden max-w-[58ch] text-base leading-relaxed text-mist md:block low:mt-3 low:max-w-[90ch] low:text-sm low:leading-snug">{lighthouse.body}</p>
      </div>

      <div className="mt-5 grid gap-6 short:mt-3 short:gap-5 md:mt-10 md:grid-cols-[1.15fr_1fr] md:gap-14 low:mt-6 max-lg:low:gap-10">
        <div>
          <div data-lh-reveal="meta" className="flex flex-wrap items-center gap-x-4 gap-y-2 font-mono text-[11px] uppercase tracking-wider md:text-xs">
            <div role="group" aria-label={lighthouse.device} className="chamfer flex border border-line">
              {(["mobile", "desktop"] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  aria-pressed={strategy === s}
                  data-track={`lighthouse_${s}`}
                  onClick={() => pick(s)}
                  className={`px-3 py-1.5 transition-colors ${strategy === s ? "bg-signal text-ink" : "text-mist hover:text-paper"}`}
                >
                  {lighthouse[s]}
                </button>
              ))}
            </div>
            {/* Always one line: this text changes when Google's report arrives, and the thread's
                rings were already drawn around the gauges below. */}
            <p title={live ? `Lighthouse ${live.lighthouseVersion}` : undefined} className="min-w-0 basis-full truncate normal-case tracking-normal text-mist xl:flex-1 xl:basis-0">
              {source}
            </p>
          </div>

          <ul className="mt-5 grid max-w-[600px] grid-cols-4 gap-3 md:mt-8 md:gap-7">
            {CATEGORIES.map((c) => {
              const s = scores[c.id];
              const name = lighthouse.categories[c.id];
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
                        <span className="sr-only">{fmt(lighthouse.score, { label: name.label })} </span>
                        <Score value={s} />
                      </span>
                    </div>
                  </div>
                  <p className="mt-2 font-mono text-[10px] uppercase tracking-wider text-mist md:mt-3 md:text-xs" aria-hidden="true">
                    <span className="lg:hidden">{name.short}</span>
                    <span className="hidden lg:inline">{name.label}</span>
                  </p>
                </li>
              );
            })}
          </ul>
        </div>

        <div data-lh-reveal="side" className="flex min-w-0 flex-col gap-4 md:gap-6 low:gap-4">
          <div>
            <div className="font-mono text-[11px] uppercase tracking-wider text-signal md:text-xs">
              {lighthouse.visit}
              <Hint id="vitals" text={lighthouse.vitalsHint} side="bottom" />
            </div>
            <dl className="mt-2 grid grid-cols-3 gap-4 border-y border-line py-3">
              {vital("LCP", (v) => `${num(v / 1000, 2)} s`, "…")}
              {vital("CLS", (v) => num(v, 3), "…")}
              {vital("INP", (v) => `${Math.round(v)} ms`, "—")}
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
                {running ? lighthouse.running : lighthouse.run}
              </button>
              <span className="font-mono text-[11px] tabular-nums text-mist md:text-xs">{running ? `${elapsed.toFixed(1)} s` : ""}</span>
            </div>
            <div
              role="log"
              aria-live="polite"
              aria-label={lighthouse.logLabel}
              data-lenis-prevent
              className="chamfer mt-3 flex h-[min(6.5rem,12.5svh)] flex-col justify-end overflow-hidden border border-line bg-panel/80 px-3 py-2 font-mono text-[10.5px] leading-relaxed md:h-[min(11rem,19svh)] md:text-xs"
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
