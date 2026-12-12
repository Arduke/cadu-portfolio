import { Fragment } from "react";
import { useContent } from "@/components/Content";
import { fmt } from "@/lib/content";
import Decode from "@/components/Decode";

/**
 * Card boxes. The anchor (read by the thread) and the article share the same
 * box, but only the article is animated — the anchor never moves.
 */
const BOX = [
  "absolute left-[5%] top-[23%] h-[70%] w-[90%] md:left-[6%] md:top-[29%] md:h-[60%] md:w-[60%]",
  "absolute left-[5%] top-[26%] h-[67%] w-[90%] md:left-auto md:right-[6%] md:top-[27%] md:h-[64%] md:w-[54%]",
];

export default function Cases() {
  const { cases, casesSection: t } = useContent();
  const count = (n: number) => fmt(t.count, { n, total: cases.length });
  return (
    <section data-section="cases" className="relative z-10 h-svh overflow-hidden">
      <div className="flex items-end justify-between gap-6 px-6 pt-[8svh] md:px-12 md:pt-[10svh] lg:px-20">
        <div>
          <p className="eyebrow mb-3 md:mb-4">{`// 03 — ${t.eyebrow}`}</p>
          <h2 className="type-heading text-[clamp(2rem,5vw,4.5rem)]">
            <Decode text={t.title} />
          </h2>
        </div>
        <p className="relative whitespace-nowrap pb-2 font-mono text-xs uppercase tracking-wider text-signal" aria-hidden="true">
          <span data-case-count="1" className="block">{count(1)}</span>
          <span data-case-count="2" className="absolute inset-0 block">{count(2)}</span>
        </p>
      </div>

      {cases.map((c, i) => (
        <Fragment key={c.title}>
          <div data-anchor={`case-${i + 1}`} className={BOX[i]} />
          <article data-case={i + 1} data-track-view={`case_${i + 1}`} className={`${BOX[i]} flex flex-col p-6 md:p-10 lg:p-12`}>
            <p className="mb-3 font-mono text-[11px] uppercase tracking-[0.14em] text-signal md:text-xs">
              case_0{i + 1}.log <span className="text-mist">· {t.status}</span> <span className="text-neon">{t.shipped}</span>
            </p>
            <h3 className="type-heading max-w-[20ch] text-[clamp(1.5rem,3vw,2.75rem)]">{c.title}</h3>
            <p className="mt-4 max-w-[60ch] text-sm leading-relaxed text-paper/80 md:mt-5 md:text-base">{c.summary}</p>
            <ul className="mt-5 space-y-2 text-[13px] leading-snug text-mist md:mt-7 md:text-[15px]">
              {c.points.map((p) => (
                <li key={p} className="flex gap-3">
                  <span aria-hidden="true" className="mt-[0.55em] h-px w-4 shrink-0 bg-neon shadow-[0_0_6px_#ff2a6d]" />
                  {p}
                </li>
              ))}
            </ul>
            <ul className="mt-auto flex flex-wrap gap-x-5 gap-y-1 pt-5 font-mono text-[11px] text-signal-hot/90 md:text-xs">
              {c.stack.map((s) => (
                <li key={s}>
                  <span aria-hidden="true" className="text-mist">#</span>
                  {s}
                </li>
              ))}
            </ul>
          </article>
        </Fragment>
      ))}
    </section>
  );
}
