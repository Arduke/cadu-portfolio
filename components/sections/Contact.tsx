import { useContent } from "@/components/Content";
import { links } from "@/lib/content";
import { copyEmail } from "@/lib/contact";
import Decode from "@/components/Decode";
import { buildInfo } from "@/lib/build";
import { LiveCount, LiveStrip } from "@/components/LiveAnalytics";

const build = buildInfo();

const RING =
  "glitch-hover flex size-full items-center justify-center rounded-full font-mono text-[11px] uppercase tracking-wider text-paper transition-colors duration-300 hover:bg-neon/15 hover:text-neon-hot sm:text-xs";

export default function Contact() {
  const { contact } = useContent();

  // w-full (also in Value and Core): ScrollTrigger copies this display:flex to
  // the pin spacer, where the section would shrink to its content on a refresh.
  return (
    <section
      data-section="contact"
      className="relative z-10 flex h-svh w-full flex-col items-center justify-center overflow-hidden px-6 text-center"
    >
      <p className="eyebrow">{`// 06 — ${contact.eyebrow}`}</p>
      <p className="mt-3 font-mono text-xs uppercase tracking-wider text-mist md:text-sm">{contact.meta}</p>
      <h2 className="type-heading mt-4 max-w-[14ch] text-[clamp(2.1rem,5.6vw,5rem)]">
        <Decode text={contact.title} />
      </h2>

      {/* Each <li> is a fixed anchor; the thread draws its ring around it. */}
      <ul className="mt-14 grid grid-cols-4 gap-3 sm:gap-6 md:mt-20 md:gap-10">
        {links.map((l) => (
          <li key={l.id} data-anchor="btn" className="relative size-[74px] sm:size-24 md:size-28">
            <a
              data-btn
              data-track={`contact_${l.id}`}
              href={l.href}
              target="_blank"
              rel="noopener noreferrer"
              className={RING}
            >
              {l.label}
            </a>
            <LiveCount id={`contact_${l.id}`} />
          </li>
        ))}
        <li data-anchor="btn" className="relative size-[74px] sm:size-24 md:size-28">
          <button type="button" data-btn data-track="contact_email" onClick={copyEmail} className={RING}>
            {contact.email}
          </button>
          <LiveCount id="contact_email" />
        </li>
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
            {build.sha && <span className="hidden text-mist sm:inline"> · {build.sha}</span>}
          </a>
        </span>
        <span className="hidden md:inline">
          {contact.shell[0]} <kbd className="text-signal">~</kbd> {contact.shell[1]}
        </span>
        <span>
          {contact.motto}<span className="text-neon motion-safe:animate-pulse">_</span>
        </span>
      </footer>
    </section>
  );
}
