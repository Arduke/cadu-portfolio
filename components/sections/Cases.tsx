import { Fragment } from "react";
import { useContent } from "@/components/Content";
import { AdPitch, AdSlot } from "@/components/adlab/Teaser";
import { fmt } from "@/lib/content";
import Decode from "@/components/Decode";

/**
 * Card boxes. The anchor (read by the thread) and the article share the same
 * box, but only the article is animated — the anchor never moves.
 */
const BOX = [
  "absolute left-[5%] top-[23%] h-[70%] w-[90%] md:left-[6%] md:top-[29%] md:h-[60%] md:w-[60%] low:top-[24%] low:h-[71%]",
  "absolute left-[5%] top-[26%] h-[67%] w-[90%] md:left-auto md:right-[6%] md:top-[27%] md:h-[64%] md:w-[54%] low:top-[24%] low:h-[71%] low:w-[60%]",
];

export default function Cases() {
  const { cases, casesSection: t } = useContent();
  const count = (n: number) => fmt(t.count, { n, total: cases.length });
  return (
    <section data-section="cases" className="relative z-10 h-svh overflow-hidden">
      <div className="flex items-end justify-between gap-6 px-6 pt-[8svh] md:px-12 md:pt-[10svh] low:pt-[max(8svh,3.5rem)] lg:px-20">
        <div>
          <p className="eyebrow mb-3 md:mb-4 low:mb-2">{`// 03 — ${t.eyebrow}`}</p>
          <h2 className="type-heading text-[clamp(2rem,5vw,4.5rem)] low:text-[min(5vw,7.5svh)]">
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
          <div data-anchor={`case-${i + 1}`} className={`${BOX[i]} pointer-events-none`} />
          <article data-case={i + 1} data-track-view={`case_${i + 1}`} className={`${BOX[i]} flex flex-col p-6 md:p-10 lg:p-12 max-xl:low:p-6 xl:low:p-8`}>
            <p className="mb-3 font-mono text-[11px] uppercase tracking-[0.14em] text-signal md:text-xs">
              case_0{i + 1}.log <span className="text-mist">· {t.status}</span> <span className="text-neon">{t.shipped}</span>
            </p>
            <h3 className="type-heading max-w-[20ch] text-[clamp(1.5rem,3vw,2.75rem)] low:max-w-none low:text-[min(3vw,5svh)]">{c.title}</h3>
            <p className="mt-4 max-w-[60ch] text-sm leading-relaxed text-paper/80 short:mt-3 short:leading-snug md:mt-5 md:text-base low:mt-3 low:max-w-none max-xl:low:text-sm max-xl:low:leading-snug">{c.summary}</p>
            <ul className="mt-5 space-y-2 text-[13px] leading-snug text-mist short:mt-3 short:space-y-1.5 short:text-xs md:mt-7 md:text-[15px] max-xl:low:mt-3 max-xl:low:space-y-1.5 max-xl:low:text-[13px] xl:low:mt-5">
              {c.points.map((p) => (
                <li key={p} className="flex gap-3">
                  <span aria-hidden="true" className="mt-[0.55em] h-px w-4 shrink-0 bg-neon shadow-[0_0_6px_#ff2a6d]" />
                  {p}
                </li>
              ))}
            </ul>
            <div className="mt-auto flex flex-wrap items-center justify-between gap-x-6 gap-y-3 pt-5 short:pt-3 low:pt-3">
              {/* On small phones case 1 needs this room for the ad pitch. */}
              <ul className={`flex flex-wrap gap-x-5 gap-y-1 font-mono text-[11px] text-signal-hot/90 md:text-xs ${i === 0 ? "max-md:[@media(max-height:740px)]:hidden" : ""}`}>
                {c.stack.map((s) => (
                  <li key={s}>
                    <span aria-hidden="true" className="text-mist">#</span>
                    {s}
                  </li>
                ))}
              </ul>
              {i === 0 && <AdPitch track="adlab_open_phone" className="w-full md:hidden" />}
            </div>
          </article>
          {i === 0 && <AdSlot className="absolute left-[69%] right-[5%] top-[29%] hidden h-[60%] md:flex low:top-[24%] low:h-[71%]" />}
        </Fragment>
      ))}
    </section>
  );
}
