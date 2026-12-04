"use client";

import { useEffect, useRef } from "react";
import { hero } from "@/lib/content";

/** Reads this visit's real Largest Contentful Paint and prints it. */
function useLcp() {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (typeof PerformanceObserver === "undefined") return;
    let po: PerformanceObserver | undefined;
    try {
      po = new PerformanceObserver((list) => {
        const entries = list.getEntries();
        const last = entries[entries.length - 1];
        if (last && ref.current) ref.current.textContent = `${Math.round(last.startTime)} ms`;
      });
      po.observe({ type: "largest-contentful-paint", buffered: true });
    } catch {
      /* LCP not supported (e.g. Safari < 17): keep the dash */
    }
    return () => po?.disconnect();
  }, []);
  return ref;
}

export default function Hero() {
  const lcpRef = useLcp();

  return (
    <section data-section="hero" className="relative z-10 h-svh overflow-hidden">
      <div className="flex h-full flex-col justify-center px-6 md:px-12 lg:px-20">
        <h1>
          <span className="eyebrow mb-3 block text-signal md:mb-4">
            {"// aka "}<span className="text-neon">{hero.nickname.toLowerCase()}</span>
          </span>
          <span className="block overflow-hidden pb-[0.06em]">
            {/* The whole name is one block (not a box per word) so it stays the
                largest text on the page: the Largest Contentful Paint. The glitch
                copies share its width, so they wrap exactly like it on phones. */}
            <span
              data-intro
              data-text={hero.name}
              style={{ "--i": 0 } as React.CSSProperties}
              className="glitch type-display block text-[clamp(2.9rem,9.6vw,9.25rem)]"
            >
              {hero.name}
            </span>
          </span>
          <span className="mt-4 block overflow-hidden md:mt-5">
            <span data-intro style={{ "--i": 1 } as React.CSSProperties} className="block font-mono text-[clamp(0.95rem,1.9vw,1.6rem)] font-normal leading-tight text-neon">
              <span aria-hidden="true" className="text-mist">&gt; </span>
              {hero.role}
              <span aria-hidden="true" className="ml-1 text-signal motion-safe:animate-pulse">█</span>
            </span>
          </span>
        </h1>

        {/* The pulse sits here, then stretches into this divider. Never animated itself. */}
        <div data-anchor="hero-divider" className="my-16 h-px w-full md:my-20" />

        {/* Not animated on purpose: on phones this paragraph is the largest text
            on screen, so it is the LCP element and must paint on the first frame. */}
        <p className="max-w-[44ch] text-base leading-relaxed text-mist md:text-lg">{hero.subtitle}</p>
      </div>

      <div className="absolute inset-x-0 bottom-6 flex items-end justify-between gap-6 px-6 font-mono text-[11px] uppercase tracking-wider text-mist md:px-12 md:text-xs lg:px-20">
        <p>
          <span className="text-signal">LCP</span> on this visit:{" "}
          <span ref={lcpRef} className="text-paper">
            —
          </span>
        </p>
        <p data-hero-hint className="hidden sm:block">
          Scroll to follow the thread <span aria-hidden="true" className="text-neon">↓</span>
        </p>
      </div>
    </section>
  );
}
