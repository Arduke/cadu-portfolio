import { contact } from "@/lib/content";
import Decode from "@/components/Decode";
import { buildInfo } from "@/lib/build";
import { LiveCount, LiveStrip } from "@/components/LiveAnalytics";

const build = buildInfo();

export default function Contact() {
  return (
    <section
      id="contact"
      data-section="contact"
      className="relative z-10 flex h-svh flex-col items-center justify-center overflow-hidden px-6 text-center"
    >
      <p className="eyebrow">{"// 06 — open channel"}</p>
      <p className="mt-3 font-mono text-xs uppercase tracking-wider text-mist md:text-sm">{contact.meta}</p>
      <h2 className="type-heading mt-4 max-w-[14ch] text-[clamp(2.1rem,5.6vw,5rem)]">
        <Decode text={contact.title} />
      </h2>

      {/* Each <li> is a fixed anchor; the thread draws its ring around it. */}
      <ul className="mt-14 grid grid-cols-4 gap-3 sm:gap-6 md:mt-20 md:gap-10">
        {contact.links.map((l) => (
          <li key={l.label} data-anchor="btn" className="relative size-[74px] sm:size-24 md:size-28">
            <a
              data-btn
              data-track={`contact_${l.label.toLowerCase()}`}
              href={l.href}
              target={l.href.startsWith("http") ? "_blank" : undefined}
              rel="noopener noreferrer"
              className="glitch-hover flex size-full items-center justify-center rounded-full font-mono text-[11px] uppercase tracking-wider text-paper transition-colors duration-300 hover:bg-neon/15 hover:text-neon-hot sm:text-xs"
            >
              {l.label}
            </a>
            <LiveCount id={`contact_${l.label.toLowerCase()}`} />
          </li>
        ))}
      </ul>

      <LiveStrip />

      <footer className="absolute inset-x-0 bottom-6 flex justify-between gap-4 px-6 font-mono text-[11px] uppercase tracking-wider text-mist md:px-12 lg:px-20">
        <span>
          © 2026 Carlos Eduardo{" "}
          <a
            data-track="footer_build"
            href={build.href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Build ${build.version}${build.sha ? `, commit ${build.sha}` : ""}`}
            className="text-signal transition-colors hover:text-signal-hot"
          >
            · {build.version}
            {build.sha && <span className="hidden text-mist/70 sm:inline"> · {build.sha}</span>}
          </a>
        </span>
        <span className="hidden md:inline">
          press <kbd className="text-signal">~</kbd> for a shell
        </span>
        <span>
          One SVG path, start to finish<span className="text-neon motion-safe:animate-pulse">_</span>
        </span>
      </footer>
    </section>
  );
}
