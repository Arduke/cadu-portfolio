"use client";

import { useEffect, useRef, useState } from "react";
import { useContent } from "@/components/Content";
import { fmt } from "@/lib/content";
import { isMotionPaused, subscribeMotion } from "@/lib/motion";
import type { SectionKey } from "@/lib/nav";
import { COUNTDOWN_MS, type Stop, advanceTour, currentStop, dwell } from "@/lib/tour";

const TICK_MS = 200;
/** Moving the mouse during the countdown freezes it this long, so the button can be reached. */
const FREEZE_MS = 2500;

/** Anything that means the visitor is busy: an open dialog, a running test, selected text, another tab. */
const busy = () =>
  document.hidden ||
  isMotionPaused() ||
  !!document.querySelector("dialog[open],[role='dialog'],[aria-busy='true']") ||
  !document.getSelection()?.isCollapsed;

const textOf = ({ key, step }: Stop) =>
  key === "cases"
    ? Array.from(document.querySelectorAll(`[data-case="${step + 1}"]`), (e) => e.textContent).join(" ")
    : key === "core" && step === 1
      ? "" // its text was already on screen in the first step
      : (document.querySelector(`[data-section="${key}"]`)?.textContent ?? "");

/** Waits for the time a stop takes to read, shows a countdown, then moves on. Any sign of life starts it over. */
export default function Tour() {
  const { tour: t, nav } = useContent();
  const [shown, setShown] = useState<{ seconds: number; name: string | null } | null>(null);
  const off = useRef(false);

  useEffect(() => {
    let at = "";
    let full = 0;
    let left = 0;
    let frozenUntil = 0;
    let mouse = [-1, -1];

    const hide = () => setShown(null);
    const restart = () => {
      left = full;
      hide();
    };
    const onTouch = (e: Event) => {
      // A press on the countdown itself is for its button to handle.
      if (!(e.target instanceof Element && e.target.closest(".tour"))) restart();
    };
    const onMove = (e: PointerEvent) => {
      // Chrome also reports a "move" when the page scrolls under a still mouse.
      if (e.clientX === mouse[0] && e.clientY === mouse[1]) return;
      mouse = [e.clientX, e.clientY];
      if (left > COUNTDOWN_MS) left = full;
      else frozenUntil = performance.now() + FREEZE_MS;
    };
    const onKey = (e: KeyboardEvent) => {
      // Someone going through the page with the keyboard sets their own pace.
      if (e.key === "Tab") off.current = true;
      restart();
    };
    // The header's pause button also turns the tour back on.
    const onMotion = () => {
      off.current = isMotionPaused();
      restart();
    };

    const tick = () => {
      const stop = off.current ? null : currentStop();
      if (!stop?.next || busy()) {
        left = full;
        return hide();
      }
      const id = `${stop.key}${stop.step}`;
      if (id !== at) {
        at = id;
        full = left = dwell(textOf(stop));
      }
      if (performance.now() >= frozenUntil) left -= TICK_MS;
      if (left <= 0) {
        left = full;
        hide();
        return advanceTour();
      }
      if (left > COUNTDOWN_MS) return hide();
      const seconds = Math.ceil(left / 1000);
      const name = stop.next === stop.key ? null : nav[stop.next as Exclude<SectionKey, "hero">];
      setShown((s) => (s?.seconds === seconds && s.name === name ? s : { seconds, name }));
    };

    const timer = window.setInterval(tick, TICK_MS);
    const restarts = ["wheel", "touchstart", "touchmove", "pointerdown"] as const;
    restarts.forEach((e) => window.addEventListener(e, onTouch, { passive: true }));
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("keydown", onKey);
    const unsubscribe = subscribeMotion(onMotion);
    return () => {
      window.clearInterval(timer);
      restarts.forEach((e) => window.removeEventListener(e, onTouch));
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("keydown", onKey);
      unsubscribe();
    };
  }, [nav]);

  if (!shown) return null;
  return (
    <div
      data-tracking-ui
      className="tour chamfer fixed bottom-3 left-1/2 z-40 flex w-max max-w-[calc(100vw-1rem)] items-center gap-4 border border-signal/60 bg-panel py-2 pl-4 pr-2 font-mono text-[12px] text-paper"
    >
      <span className="tabular-nums">
        {shown.name ? fmt(t.next, { s: shown.seconds, name: shown.name }) : fmt(t.more, { s: shown.seconds })}
      </span>
      <button
        type="button"
        data-track="tour_stay"
        onClick={() => {
          off.current = true;
          setShown(null);
        }}
        className="border border-neon/70 bg-neon/10 px-3 py-1.5 text-neon-hot transition-colors hover:bg-neon hover:text-ink"
      >
        {t.stay}
      </button>
      <span
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-0.5 origin-left bg-signal transition-transform duration-1000 ease-linear"
        style={{ transform: `scaleX(${(shown.seconds * 1000) / COUNTDOWN_MS})` }}
      />
    </div>
  );
}
