"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { useContent } from "./Content";
import { count, getServerState, getState, startLive, subscribe } from "@/lib/ga-live";

const useLive = () => useSyncExternalStore(subscribe, getState, getServerState);

/** Clicks on one data-track id over the report range, read back from GA4. */
export function LiveCount({ id }: { id: string }) {
  const { analytics } = useContent();
  const s = useLive();
  const ok = s.report?.ok === true;
  const n = count(s, `cta_click:${id}`);
  return (
    <span data-live className="pointer-events-none absolute inset-x-[-1rem] top-full mt-3 block text-center font-mono text-[10px] tabular-nums tracking-wider text-mist sm:text-[11px]">
      {ok ? (
        <>
          <span className="text-signal-hot">{n}</span> {n === 1 ? analytics.click : analytics.clicks}
        </>
      ) : null}
    </span>
  );
}

/** One line under the contact buttons: GA4's last 30 minutes, live. */
export function LiveStrip() {
  const { analytics } = useContent();
  const ref = useRef<HTMLParagraphElement>(null);
  const s = useLive();

  useEffect(() => {
    startLive(ref.current?.closest("[data-section]") ?? ref.current);
  }, []);

  const r = s.report;
  return (
    // Fixed height and always rendered: the numbers fill in without moving anything.
    <p
      ref={ref}
      data-live
      className="mt-16 flex h-5 items-center justify-center gap-x-3 font-mono text-[10.5px] uppercase tracking-wider text-mist md:mt-20 md:text-xs"
    >
      {r === null ? (
        <span className="text-mist">{analytics.loading}</span>
      ) : r.ok ? (
        <>
          <span className="flex items-center gap-1.5 text-signal">
            <span aria-hidden="true" className="text-neon motion-safe:animate-pulse">●</span>
            {analytics.live}
          </span>
          <span>
            <span className="text-paper">{r.realtime.activeUsers}</span> {analytics.active}
          </span>
          <span>
            <span className="text-paper">{count(s, "realtime")}</span> {analytics.events}
          </span>
        </>
      ) : (
        <span className="text-mist">{analytics.offline}</span>
      )}
    </p>
  );
}
