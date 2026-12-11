"use client";

import { useEffect } from "react";
import { initGtag, loadGtagScript, setGaDisabled, track } from "@/lib/analytics";
import { TRACKING_EVENT, isTrackingDisabled } from "@/lib/tracking";

const LOAD_EVENTS = ["pointerdown", "keydown", "wheel", "touchstart", "scroll"] as const;
const IDLE_DELAY_MS = 4000;

/**
 * Real GA4. The gtag.js script stays out of the first load: it is fetched on
 * the first interaction, or a few seconds after the page goes idle. Events
 * queued before that are replayed when it arrives.
 *
 * Clicks on [data-track="<id>"] send `cta_click`; each [data-section] and
 * [data-track-view="<name>"] sends `component_view` the first time half of it
 * is on screen. The [ disable ] choice of the tracking panel turns all of it off.
 */
export default function Analytics() {
  useEffect(() => {
    if (isTrackingDisabled()) setGaDisabled(true);
    initGtag();

    /* ---- load gtag.js late ---- */
    let timer = 0;
    let idle = 0;
    const disarm = () => {
      window.clearTimeout(timer);
      if (idle && "cancelIdleCallback" in window) cancelIdleCallback(idle);
      for (const e of LOAD_EVENTS) window.removeEventListener(e, load);
      window.removeEventListener("load", later);
    };
    const load = () => {
      disarm();
      loadGtagScript();
    };
    for (const e of LOAD_EVENTS) window.addEventListener(e, load, { once: true, passive: true });
    const later = () => {
      timer = window.setTimeout(() => {
        if ("requestIdleCallback" in window) idle = requestIdleCallback(load, { timeout: 2000 });
        else load();
      }, IDLE_DELAY_MS);
    };
    if (document.readyState === "complete") later();
    else window.addEventListener("load", later, { once: true });

    /* ---- cta_click ---- */
    const onClick = (e: MouseEvent) => {
      const el = (e.target as Element | null)?.closest<HTMLElement>("[data-track]");
      const id = el?.dataset.track;
      if (!el || !id) return;
      const section = el.closest<HTMLElement>("[data-section]")?.dataset.section ?? "header";
      track("cta_click", { cta_id: id, section }, id);
    };
    document.addEventListener("click", onClick, true);

    /* ---- component_view, once per page each ---- */
    const seen = new Set<string>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.intersectionRatio < 0.5) continue;
          const el = entry.target as HTMLElement;
          const name = el.dataset.trackView || el.dataset.section;
          io.unobserve(el);
          if (!name || seen.has(name)) continue;
          seen.add(name);
          track("component_view", { component: name }, name);
        }
      },
      { threshold: [0, 0.5] },
    );
    document.querySelectorAll("[data-section],[data-track-view]").forEach((el) => io.observe(el));

    const onTrackingChange = (e: Event) => setGaDisabled((e as CustomEvent<{ off: boolean }>).detail.off);
    window.addEventListener(TRACKING_EVENT, onTrackingChange);

    return () => {
      disarm();
      window.removeEventListener(TRACKING_EVENT, onTrackingChange);
      document.removeEventListener("click", onClick, true);
      io.disconnect();
    };
  }, []);

  return null;
}
