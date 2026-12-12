"use client";

import { useEffect, useRef } from "react";
import { useContent } from "@/components/Content";
import Hint from "@/components/Hint";
import Decode from "@/components/Decode";
import { GRAPH_BUDGET_Y, WATERFALL_AXIS_Y, WATERFALL_ROWS } from "@/lib/geometry";

/** Real frame-rate meter; only runs while the section is on screen. */
function useFps() {
  const sectionRef = useRef<HTMLElement>(null);
  const valueRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    let raf = 0;
    let frames = 0;
    let last = performance.now();

    const loop = (now: number) => {
      frames++;
      if (now - last >= 500) {
        const fps = Math.round((frames * 1000) / (now - last));
        if (valueRef.current) valueRef.current.textContent = String(fps);
        frames = 0;
        last = now;
      }
      raf = requestAnimationFrame(loop);
    };

    const io = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(raf);
      if (entry.isIntersecting) {
        frames = 0;
        last = performance.now();
        raf = requestAnimationFrame(loop);
      }
    });
    io.observe(section);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, []);

  return { sectionRef, valueRef };
}

export default function Core() {
  const { core } = useContent();
  const { sectionRef, valueRef } = useFps();

  return (
    <section
      ref={sectionRef}
      data-section="core"
      className="relative z-10 flex h-svh w-full flex-col overflow-hidden px-6 pt-[8svh] pb-[max(3.5rem,6svh)] short:pb-12 md:block md:px-12 md:pt-[10svh] md:pb-0 lg:px-20"
    >
      <p className="eyebrow mb-3 md:mb-4">{`// 02 — ${core.eyebrow}`}</p>
      <h2 className="type-heading max-w-[17ch] text-[clamp(2rem,5vw,4.5rem)] short:text-[1.75rem] low:text-[min(5vw,7.5svh)]">
        <Decode text={core.title} />
      </h2>

      {/* On phones the graph takes the height left under the topics, with room
          above for the FPS reading and below for its axis label, so neither
          lands on the topics or off the bottom of a short screen. */}
      <div className="mt-5 flex min-h-0 flex-1 flex-col gap-14 short:mt-3 short:gap-12 md:mt-12 md:grid md:grid-cols-[1.1fr_1fr] md:gap-16 low:mt-[5svh] max-lg:low:grid-cols-[1.4fr_1fr] max-lg:low:gap-10">
        <ul className="grid grid-cols-2 gap-x-5 gap-y-4 short:gap-y-2.5 md:gap-x-10 md:gap-y-10 low:gap-y-4 max-lg:low:gap-x-6">
          {core.topics.map((t, i) => (
            <li key={t.title} data-topic data-track-trigger={t.id === "data" ? "" : undefined}>
              <h3 className="text-sm font-medium short:text-[13px] md:text-xl low:text-base low:leading-tight">
                <span aria-hidden="true" className="mr-2 font-mono text-[0.7em] text-neon">
                  0{i + 1}
                </span>
                {t.title}
              </h3>
              <ul className="mt-1.5 space-y-0.5 text-[12.5px] leading-snug text-mist short:mt-1 short:space-y-0 short:text-[11.5px] md:mt-3 md:space-y-1 md:text-[15px] low:mt-1.5 low:space-y-0.5 low:text-[13px]">
                {t.items.map((i) => (
                  <li key={i}>{i}</li>
                ))}
              </ul>
            </li>
          ))}
        </ul>

        <div className="relative min-h-24 flex-1 md:h-[44svh] md:flex-none">
          {/* Anchor for the waterfall and the frame-time graph. */}
          <div data-anchor="core-graph" className="absolute inset-0" />

          {/* Waterfall labels: three requests in flight at once. */}
          <div data-core-wf className="absolute inset-0 font-mono text-[11px] text-mist md:text-xs">
            {WATERFALL_ROWS.map((row, i) => (
              <span
                key={row.y}
                className="absolute whitespace-nowrap"
                style={{ top: `calc(${row.y * 100}% - 1.7em)`, left: `${row.from * 100}%` }}
              >
                {core.requests[i]}
              </span>
            ))}
            <span className="absolute left-0" style={{ top: `calc(${WATERFALL_AXIS_Y * 100}% + 0.6em)` }}>
              0 ms
            </span>
            <span className="absolute right-0" style={{ top: `calc(${WATERFALL_AXIS_Y * 100}% + 0.6em)` }}>
              {core.parallel}
            </span>
          </div>

          {/* Graph labels: frame budget and a live FPS reading. */}
          <div data-core-graph-labels className="absolute inset-0 text-mist">
            <p className="absolute right-0 top-[-2.6em] text-right md:top-[-3.2em]">
              <span ref={valueRef} className="font-mono text-3xl text-signal-hot short:text-2xl md:text-5xl low:text-4xl">
                60
              </span>
              <span className="ml-1.5 text-sm md:text-base">{core.fps}</span>
              <Hint id="fps" text={core.fpsHint} side="bottom" align="right" />
            </p>
            <span
              className="absolute right-0 font-mono text-[11px] md:text-xs"
              style={{ top: `calc(${GRAPH_BUDGET_Y * 100}% - 1.8em)` }}
            >
              {core.budget}
            </span>
            <span className="absolute bottom-[-1.8em] left-0 font-mono text-[11px] md:text-xs">{core.frameTime}</span>
          </div>
        </div>
      </div>
    </section>
  );
}
