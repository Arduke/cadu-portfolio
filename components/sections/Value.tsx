import { value } from "@/lib/content";
import Decode from "@/components/Decode";

export default function Value() {
  return (
    <section data-section="value" className="relative z-10 h-svh overflow-hidden">
      <div className="px-6 pt-[9svh] md:px-12 md:pt-[11svh] lg:px-20">
        <p className="eyebrow mb-3 md:mb-4">{"// 01 — how I deliver"}</p>
        <h2 className="type-heading max-w-[15ch] text-[clamp(2.1rem,5.4vw,4.75rem)]">
          <Decode text={value.title} />
        </h2>
        <p className="mt-4 max-w-[58ch] text-sm leading-relaxed text-mist md:mt-6 md:text-lg">{value.body}</p>
      </div>

      {/* Anchor for the vertical timeline. */}
      <div data-anchor="value-line" className="absolute left-1/2 top-[54%] bottom-[15%] w-px md:top-[47%]" />

      <div className="absolute inset-x-0 top-[55%] bottom-[15%] grid grid-cols-2 md:top-[48%]">
        <div data-reveal="value-left" className="flex flex-col gap-3 pl-6 pr-5 text-right md:gap-5 md:pl-12 md:pr-14 lg:pl-20">
          <h3 className="text-lg font-medium md:text-3xl">
            {value.speed.title} <span aria-hidden="true" className="font-mono text-[0.6em] text-neon">&lt;/&gt;</span>
          </h3>
          {value.speed.points.map((p) => (
            <p key={p} className="ml-auto max-w-[30ch] text-[13px] leading-snug text-mist md:text-base">
              {p}
            </p>
          ))}
        </div>
        <div data-reveal="value-right" className="flex flex-col gap-3 pl-5 pr-6 md:gap-5 md:pl-14 md:pr-12 lg:pr-20">
          <h3 className="text-lg font-medium md:text-3xl">
            <span aria-hidden="true" className="font-mono text-[0.6em] text-signal">{"{}"}</span> {value.quality.title}
          </h3>
          {value.quality.points.map((p) => (
            <p key={p} className="max-w-[30ch] text-[13px] leading-snug text-mist md:text-base">
              {p}
            </p>
          ))}
        </div>
      </div>

      <ul data-reveal="value-tags" className="absolute inset-x-0 bottom-[5%] flex flex-wrap justify-center gap-2 px-6 md:gap-3">
        {value.tags.map((t) => (
          <li key={t} className="chamfer border border-signal/40 bg-signal/5 px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-wider text-signal-hot md:px-4 md:text-xs">
            {t}
          </li>
        ))}
      </ul>
    </section>
  );
}
