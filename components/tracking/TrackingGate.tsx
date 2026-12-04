"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { TRACKING_EVENT, isTrackingDisabled, setTrackingDisabled } from "@/lib/tracking";

// The session (listeners, overlay, panel) is its own chunk, fetched only once
// the visitor reaches the "Data & analytics" card. It never loads in a
// Lighthouse run, which doesn't scroll.
const TrackingSession = dynamic(() => import("./TrackingSession"), { ssr: false });

/**
 * Waits for the "Data & analytics" card ([data-track-trigger]) to be on screen
 * and actually visible (the master timeline fades it in), then starts the
 * fake tracking session. Respects the [ disable ] choice in localStorage.
 */
export default function TrackingGate() {
  const [on, setOn] = useState(false);

  useEffect(() => {
    let io: IntersectionObserver | null = null;
    let poll = 0;

    const disarm = () => {
      io?.disconnect();
      io = null;
      window.clearInterval(poll);
    };

    const arm = () => {
      const trigger = document.querySelector<HTMLElement>("[data-track-trigger]");
      if (!trigger) return;
      io = new IntersectionObserver(
        ([entry]) => {
          window.clearInterval(poll);
          if (entry.intersectionRatio < 0.6) return;
          // On screen; start once the timeline has faded it in.
          poll = window.setInterval(() => {
            if (Number(getComputedStyle(trigger).opacity) >= 0.8) {
              disarm();
              setOn(true);
            }
          }, 150);
        },
        { threshold: [0, 0.6] },
      );
      io.observe(trigger);
    };

    const onChange = (e: Event) => {
      const off = (e as CustomEvent<{ off: boolean }>).detail.off;
      disarm();
      setOn(!off);
    };

    if (!isTrackingDisabled()) arm();
    window.addEventListener(TRACKING_EVENT, onChange);
    return () => {
      disarm();
      window.removeEventListener(TRACKING_EVENT, onChange);
    };
  }, []);

  return on ? <TrackingSession onDisable={() => setTrackingDisabled(true)} /> : null;
}
