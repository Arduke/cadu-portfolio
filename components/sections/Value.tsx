import { useContent } from "@/components/Content";
import Decode from "@/components/Decode";

export default function Value() {
  const { value } = useContent();
  return (
    <section data-section="value" className="relative z-10 flex h-svh w-full flex-col overflow-hidden md:block">
      <div className="px-6 pt-[9svh] short:pt-[8.5svh] md:px-12 md:pt-[11svh] lg:px-20">
        <p className="eyebrow mb-3 md:mb-4">{`// 01 — ${value.eyebrow}`}</p>
        <h2 className="type-heading max-w-[15ch] text-[clamp(2.1rem,5.4vw,4.75rem)] short:text-[1.85rem]">
          <Decode text={value.title} />
        </h2>
        <p className="mt-4 max-w-[58ch] text-sm leading-relaxed text-mist short:mt-3 short:text-[13px] short:leading-snug md:mt-6 md:text-lg">
          {value.body}
        </p>
      </div>

      {/* On phones the columns and the tags flow under the copy, so they can't
          overlap on short screens; from md up they sit at fixed heights. The
          thread is measured from the anchor either way. */}
      <div className="relative mt-[clamp(1rem,7svh,4rem)] min-h-0 flex-1 md:absolute md:inset-x-0 md:top-[48%] md:bottom-[15%] md:mt-0">
        {/* Anchor for the vertical timeline. */}
        <div data-anchor="value-line" className="absolute left-1/2 top-[-1svh] bottom-0 w-px" />

        <div className="grid h-full grid-cols-2">
          <div data-reveal="value-left" className="flex flex-col gap-2.5 pl-6 pr-5 text-right short:gap-2 md:gap-5 md:pl-12 md:pr-14 lg:pl-20">
            <h3 className="text-lg font-medium short:text-base md:text-3xl">
              {value.speed.title} <span aria-hidden="true" className="font-mono text-[0.6em] text-neon">&lt;/&gt;</span>
            </h3>
            {value.speed.points.map((p) => (
              <p key={p} className="ml-auto max-w-[30ch] text-[13px] leading-snug text-mist short:text-xs md:text-base">
                {p}
              </p>
            ))}
          </div>
          <div data-reveal="value-right" className="flex flex-col gap-2.5 pl-5 pr-6 short:gap-2 md:gap-5 md:pl-14 md:pr-12 lg:pr-20">
            <h3 className="text-lg font-medium short:text-base md:text-3xl">
              <span aria-hidden="true" className="font-mono text-[0.6em] text-signal">{"{}"}</span> {value.quality.title}
            </h3>
            {value.quality.points.map((p) => (
              <p key={p} className="max-w-[30ch] text-[13px] leading-snug text-mist short:text-xs md:text-base">
                {p}
              </p>
            ))}
          </div>
        </div>
      </div>

      <ul
        data-reveal="value-tags"
        className="relative mt-4 mb-[max(1.25rem,4svh)] flex flex-wrap justify-center gap-1.5 px-6 short:mt-3 short:px-4 md:absolute md:inset-x-0 md:bottom-[5%] md:m-0 md:gap-3"
      >
        {value.tags.map((t) => (
          <li
            key={t}
            className="chamfer border border-signal/40 bg-signal/5 px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-wide text-signal-hot short:px-2 short:py-1 md:px-4 md:text-xs md:tracking-wider"
          >
            {t}
          </li>
        ))}
      </ul>
    </section>
  );
}
