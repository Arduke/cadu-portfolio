import { useContent } from "@/components/Content";
import { openAdLab } from "@/lib/ad-lab";

const CTA = "chamfer border border-neon bg-neon/15 font-mono uppercase text-neon-hot transition-colors group-hover:bg-neon group-hover:text-ink";

/** A price nobody can read yet: the last digits never stop rolling (globals.css, .lab-reel). */
function Price() {
  const { teaser: t } = useContent().adLab;
  return (
    <span aria-hidden="true" data-nofit className="flex items-end font-mono leading-none text-signal-hot">
      <span className="mr-[0.35em] pb-[0.12em] text-[0.45em] text-mist">US$</span>
      {t.price}
      {[0, 1].map((i) => (
        <span key={i} className="relative inline-block h-[1em] overflow-hidden">
          <span className="lab-reel block" style={{ animationDuration: `${0.9 + i * 0.5}s` }}>
            {"73915286407".split("").map((d, n) => (
              <span key={n} className="block h-[1em]">
                {d}
              </span>
            ))}
          </span>
        </span>
      ))}
    </span>
  );
}

/** The way into the ad lab: an empty ad slot that is selling the visitor. Fills the space beside case 01. */
export function AdSlot({ className }: { className: string }) {
  const { teaser: t } = useContent().adLab;
  return (
    <button
      type="button"
      data-case="1"
      data-track="adlab_open"
      aria-haspopup="dialog"
      onClick={openAdLab}
      className={`group hud flex-col justify-between gap-3 border border-dashed border-neon/60 bg-neon/[0.07] p-4 text-left transition-colors hover:bg-neon/15 lg:p-6 ${className}`}
    >
      <span className="font-mono text-[11px] uppercase tracking-wider text-neon-hot">
        <span aria-hidden="true" className="mr-2 inline-block size-2 rounded-full bg-neon motion-safe:animate-pulse" />
        {t.slot}
      </span>
      <span className="block">
        <span className="type-heading block text-[clamp(1.35rem,2.5vw,2.5rem)]">{t.title}</span>
        <span className="mt-3 block text-[13px] leading-snug text-paper/80 lg:text-base">{t.body}</span>
      </span>
      <span className="block text-[clamp(1.6rem,3vw,3.2rem)]">
        <Price />
      </span>
      <span className="block">
        <span className={`${CTA} block px-2 py-2.5 text-center text-[11px] tracking-wide lg:text-[13px]`}>{t.cta}</span>
        <span className="mt-2 block text-center font-mono text-[11px] text-mist">{t.fine}</span>
      </span>
    </button>
  );
}

/** The same invitation in one line, for phones and the hero. */
export function AdPitch({ className, track }: { className: string; track: string }) {
  const { teaser: t } = useContent().adLab;
  return (
    <button type="button" data-track={track} aria-haspopup="dialog" onClick={openAdLab} className={`group text-left ${className}`}>
      <span className={`${CTA} flex flex-wrap items-center gap-x-3 gap-y-0.5 px-4 py-2.5 text-xs tracking-wide`}>
        <span className="text-paper group-hover:text-ink">{t.title}</span>
        <span>{t.cta}</span>
      </span>
    </button>
  );
}
