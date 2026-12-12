"use client";

import { useEffect, useRef, useState } from "react";
import { useContent } from "@/components/Content";
import { type DataLayerEvent, clock, elementId, flowOf, pushDataLayer } from "@/lib/tracking";

type Row = { id: number; time: string; event: string; flow: string; detail: string };

const MAX_ROWS = 6;
const FLASH_MS = 3000;
const DEPTHS = [25, 50, 75, 90, 100];
// Not tabindex="-1": that is <main> (the skip link's target), and outlining the
// whole page instead of the text that was tapped shows nothing on screen.
const INTERACTIVE = "a,button,input,select,textarea,summary,[role='button'],[tabindex]:not([tabindex='-1'])";
const TAP_MS = 600;
const TAP_SLOP = 10;

/** Text a person would read: skips decorative aria-hidden bits like "03". */
function visibleText(el: Element): string {
  if (!el.querySelector("[aria-hidden='true']")) return el.textContent ?? "";
  const copy = el.cloneNode(true) as Element;
  copy.querySelectorAll("[aria-hidden='true']").forEach((n) => n.remove());
  return copy.textContent ?? "";
}

/**
 * A pretend GA4/GTM session. Every click and focus gets a neon outline and a
 * tooltip with the payload, and the payload is pushed to window.dataLayer for
 * real. Section views (with time spent) and scroll depth are logged too.
 * Nothing is sent anywhere.
 */
export default function TrackingSession({ onDisable }: { onDisable: () => void }) {
  const { tracking } = useContent();
  const [rows, setRows] = useState<Row[]>([]);
  // Client-only component (loaded with ssr:false), so reading the viewport here is safe.
  const [wide] = useState(() => window.matchMedia("(min-width: 768px)").matches);
  const [open, setOpen] = useState(wide);
  const layerRef = useRef<HTMLDivElement>(null);
  const touched = useRef(false);
  // Outlives the effect: if it runs again (Strict Mode does that in dev) the rows
  // are still there, and counting from 1 again would repeat their keys.
  const seq = useRef(0);

  useEffect(() => {
    const layer = layerRef.current;
    if (!layer) return;

    const log = (e: DataLayerEvent, detail: string) => {
      const time = clock();
      const id = ++seq.current;
      pushDataLayer({ ...e, timestamp: time, "gtm.uniqueEventId": id });
      const row: Row = { id, time, event: e.event, flow: e.flow ?? "global", detail };
      setRows((r) => [row, ...r].slice(0, MAX_ROWS));
      return time;
    };

    /* ---- Outline + tooltip over the element that fired ---- */
    const flash = (el: Element, title: string, lines: [string, string][], x: number, y: number) => {
      // Keep at most a few overlays alive when someone clicks around fast.
      while (layer.childElementCount >= 6) layer.firstElementChild?.remove();

      const r = el.getBoundingClientRect();
      const box = document.createElement("div");
      box.className = "trk-box";
      box.style.cssText = `left:${r.left - 3}px;top:${r.top - 3}px;width:${r.width + 6}px;height:${r.height + 6}px`;

      const tip = document.createElement("div");
      tip.className = "trk-tip chamfer";
      const head = document.createElement("div");
      head.className = "trk-title";
      head.textContent = title;
      tip.append(head);
      for (const [k, v] of lines) {
        const line = document.createElement("div");
        const key = document.createElement("span");
        key.className = "trk-k";
        key.textContent = `${k}: `;
        line.append(key, document.createTextNode(v));
        tip.append(line);
      }
      const W = window.innerWidth;
      const H = window.innerHeight;
      const left = Math.max(8, Math.min(x + 14, W - 276));
      const top = y + 190 > H ? Math.max(8, y - 172) : y + 18;
      tip.style.cssText = `left:${left}px;top:${top}px`;

      layer.append(box, tip);
      window.setTimeout(() => {
        box.remove();
        tip.remove();
      }, FLASH_MS);
    };

    const fire = (event: "click" | "focus", target: Element, x: number, y: number) => {
      if (target.closest("[data-tracking-ui]")) return;
      const el = target.closest(INTERACTIVE) ?? target;
      const flow = flowOf(el);
      const id = elementId(el);
      const label = (el.getAttribute("aria-label") || visibleText(el) || el.tagName).trim().replace(/\s+/g, " ").slice(0, 40);
      const px = Math.round(x);
      const py = Math.round(y);
      const time = log(
        { event, flow, element_id: id, element_tag: el.tagName.toLowerCase(), element_text: label, x: px, y: py },
        id,
      );
      flash(el, event === "click" ? tracking.tip : tracking.tipFocus, [["event", event], ["flow", flow], ["element_id", id], ["time", time], ["x/y", `${px} / ${py}`]], px, py);
    };

    // A mouse click also focuses buttons and links; report that once, as a click.
    let lastPointer = { el: null as Element | null, t: 0, x: 0, y: 0 };
    const onPointerDown = (e: PointerEvent) => {
      lastPointer = { el: e.target as Element, t: performance.now(), x: e.clientX, y: e.clientY };
    };
    // iOS Safari only sends "click" for links, buttons and the like, so a tap on
    // plain text would record nothing. Read taps from the pointer instead, and
    // skip the click that follows where there is one. (A scroll ends in
    // pointercancel, or moves too far to be a tap.)
    let lastTap = -Infinity;
    const onPointerUp = (e: PointerEvent) => {
      if (e.pointerType !== "touch" || !e.isPrimary || !(e.target instanceof Element)) return;
      const now = performance.now();
      const held = now - lastPointer.t;
      lastPointer.t = now; // the browser moves focus after the finger lifts
      if (held > TAP_MS || Math.hypot(e.clientX - lastPointer.x, e.clientY - lastPointer.y) > TAP_SLOP) return;
      lastTap = now;
      fire("click", e.target, e.clientX, e.clientY);
    };
    const onClick = (e: MouseEvent) => {
      if (!(e.target instanceof Element)) return;
      if (e.detail !== 0 && performance.now() - lastTap < TAP_MS) return;
      // Keyboard "clicks" report 0,0: use the element's centre instead.
      if (e.detail === 0) {
        const r = e.target.getBoundingClientRect();
        fire("click", e.target, r.left + r.width / 2, r.top + r.height / 2);
      } else fire("click", e.target, e.clientX, e.clientY);
    };
    const onFocus = (e: FocusEvent) => {
      const t = e.target;
      if (!(t instanceof Element)) return;
      if (performance.now() - lastPointer.t < 400 && lastPointer.el && t.contains(lastPointer.el)) return;
      const r = t.getBoundingClientRect();
      fire("focus", t, r.left + r.width / 2, r.top + r.height / 2);
    };

    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("pointerup", onPointerUp, true);
    document.addEventListener("click", onClick, true);
    document.addEventListener("focusin", onFocus, true);

    /* ---- section_view, with time spent in the section ---- */
    let current: { name: string; since: number } | null = null;
    const leave = () => {
      if (!current) return;
      const ms = Math.round(performance.now() - current.since);
      log({ event: "section_view", flow: current.name, engagement_time_msec: ms }, `${(ms / 1000).toFixed(1)} s`);
      current = null;
    };
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const name = (entry.target as HTMLElement).dataset.section ?? "unknown";
          if (entry.intersectionRatio >= 0.5) {
            if (current?.name === name) continue;
            leave();
            current = { name, since: performance.now() };
            // Fold out of the way of the Lighthouse run log, unless the visitor chose a state.
            if (wide && !touched.current) setOpen(name !== "lighthouse");
          } else if (current?.name === name) {
            leave();
          }
        }
      },
      { threshold: [0, 0.5] },
    );
    document.querySelectorAll("[data-section]").forEach((s) => io.observe(s));

    /* ---- scroll_depth, once per threshold ---- */
    const reached = new Set<number>();
    let raf = 0;
    const measure = () => {
      raf = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const pct = max > 0 ? (window.scrollY / max) * 100 : 100;
      for (const d of DEPTHS) {
        if (pct + 0.5 >= d && !reached.has(d)) {
          reached.add(d);
          log({ event: "scroll_depth", flow: "global", percent_scrolled: d }, `${d}%`);
        }
      }
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(measure);
    };
    window.addEventListener("scroll", onScroll, { passive: true });

    log({ event: "tracking_session_start", flow: "core", container: "GTM-SIMULATED" }, "GTM-SIMULATED");
    measure();

    return () => {
      leave();
      io.disconnect();
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("pointerup", onPointerUp, true);
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("focusin", onFocus, true);
      pushDataLayer({ event: "tracking_session_end", timestamp: clock() });
      layer.replaceChildren();
    };
  }, [wide, tracking]);

  return (
    <>
      <div ref={layerRef} aria-hidden="true" className="pointer-events-none fixed inset-0 z-[55]" />

      <p role="status" className="trk-toast chamfer pointer-events-none fixed left-1/2 top-20 z-[56] border border-signal/60 bg-panel px-4 py-2 w-max max-w-[calc(100vw-2rem)] text-center text-sm text-signal-hot md:text-base">
        <span aria-hidden="true" className="mr-2 text-neon">●</span>
        {tracking.toast}
      </p>

      <aside
        data-tracking-ui
        data-lenis-prevent
        aria-label={tracking.panelLabel}
        className={`chamfer fixed bottom-3 right-4 z-[56] w-[min(300px,calc(100vw-2rem))] border border-line bg-panel/95 font-mono text-[10.5px] leading-relaxed text-mist shadow-[0_0_24px_rgb(255_42_109/0.18)] md:bottom-16 md:right-6 ${open ? "" : "max-md:w-auto"}`}
      >
        <div className="flex items-center justify-between gap-3 border-b border-line px-3 py-2">
          <button
            type="button"
            onClick={() => {
              touched.current = true;
              setOpen((o) => !o);
            }}
            aria-expanded={open}
            className="flex items-center gap-2 uppercase tracking-wider text-paper"
          >
            {tracking.panelTitle}
            <span className="flex items-center gap-1 text-neon">
              <span aria-hidden="true" className="motion-safe:animate-pulse">●</span> {tracking.rec}
            </span>
            <span aria-hidden="true" className="text-mist">{open ? "–" : "+"}</span>
          </button>
          <button type="button" onClick={onDisable} className="text-neon-hot hover:text-neon">
            {tracking.disable}
          </button>
        </div>
        {open && (
          // Fixed height: a list that grew upward would move the panel (a layout shift).
          <ol className="h-[8.6rem] space-y-0.5 overflow-hidden px-3 py-2">
            {rows.map((r) => (
              <li key={r.id} className="grid grid-cols-[auto_1fr] gap-x-2">
                <span className="text-mist">{r.time.slice(3)}</span>
                <span className="truncate">
                  <span className="text-signal-hot">{r.event}</span> <span className="text-neon-hot">{r.flow}</span>{" "}
                  <span className="text-paper/80">{r.detail}</span>
                </span>
              </li>
            ))}
          </ol>
        )}
        {/* On phones the collapsed panel is just its header row, so it hides less of the page. */}
        <p className={`border-t border-line px-3 py-1.5 text-[10px] text-mist ${open ? "" : "max-md:hidden"}`}>{tracking.disclaimer}</p>
      </aside>
    </>
  );
}
