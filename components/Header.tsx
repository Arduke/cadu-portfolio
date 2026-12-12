"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { PATHS } from "@/lib/content";
import { isMotionPaused, restoreMotion, setMotionPaused, subscribeMotion } from "@/lib/motion";
import { SECTIONS, type SectionKey, getCurrentSection, goToSection, subscribeSection } from "@/lib/nav";
import { openTerminal } from "@/lib/terminal";
import { useContent } from "./Content";

const ITEMS = SECTIONS.filter((s): s is Exclude<SectionKey, "hero"> => s !== "hero");

function MotionToggle() {
  const { ui } = useContent();
  const paused = useSyncExternalStore(subscribeMotion, isMotionPaused, () => false);
  useEffect(restoreMotion, []);
  const label = paused ? ui.playMotion : ui.pauseMotion;
  return (
    <button
      type="button"
      data-track="header_motion"
      aria-label={label}
      title={label}
      onClick={() => setMotionPaused(!paused)}
      className="flex size-8 items-center justify-center text-mist transition-colors hover:text-signal-hot"
    >
      <svg viewBox="0 0 12 12" aria-hidden="true" className="size-3" fill="currentColor">
        {paused ? <path d="M2 1v10l9-5z" /> : <path d="M2 1h3v10H2zM7 1h3v10H7z" />}
      </svg>
    </button>
  );
}

/** Two real links, so each language is its own crawlable page. Keeps the section you're in. */
function LanguageSwitch({ section }: { section: SectionKey }) {
  const { lang, ui } = useContent();
  const hash = section === "hero" ? "" : `#${section}`;
  return (
    <div role="group" aria-label={ui.language} className="chamfer flex border border-line font-mono text-[12px]">
      {(["pt", "en"] as const).map((l) => (
        <a
          key={l}
          href={`${PATHS[l]}${hash}`}
          hrefLang={l === "pt" ? "pt-BR" : "en"}
          lang={l === "pt" ? "pt-BR" : "en"}
          aria-label={l === "pt" ? "PT, português" : "EN, English"}
          aria-current={l === lang ? "true" : undefined}
          data-track={`lang_${l}`}
          className={`px-2.5 py-1.5 transition-colors ${l === lang ? "bg-signal text-ink" : "text-mist hover:text-paper"}`}
        >
          {l.toUpperCase()}
        </a>
      ))}
    </div>
  );
}

export default function Header() {
  const { ui, nav } = useContent();
  const section = useSyncExternalStore(subscribeSection, getCurrentSection, () => "hero" as const);
  const [open, setOpen] = useState(false);
  const menuBtn = useRef<HTMLButtonElement>(null);
  const header = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      menuBtn.current?.focus();
    };
    const onDown = (e: PointerEvent) => {
      if (!header.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [open]);

  const go = (e: React.MouseEvent, key: SectionKey) => {
    // Let ctrl/middle click open a new tab; the page handles the #hash there.
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    setOpen(false);
    goToSection(key);
  };

  const items = (keys: typeof ITEMS, cls: (on: boolean) => string) =>
    keys.map((k) => (
      <li key={k}>
        <a
          href={`#${k}`}
          data-track={`nav_${k}`}
          aria-current={section === k ? "true" : undefined}
          onClick={(e) => go(e, k)}
          className={cls(section === k)}
        >
          {nav[k]}
        </a>
      </li>
    ));

  return (
    <header
      ref={header}
      data-header
      data-flow="header"
      className="fixed inset-x-0 top-0 z-30 bg-gradient-to-b from-ink via-ink/85 to-transparent px-6 pb-5 pt-4 text-sm md:px-12 lg:px-20"
    >
      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          data-track="header_terminal"
          onClick={openTerminal}
          aria-label={`// CADU_ ${ui.openTerminal}`}
          className="py-2 font-mono text-[13px] tracking-wider text-signal hover:text-signal-hot"
        >
          {"// CADU"}<span className="text-neon motion-safe:animate-pulse">_</span>
        </button>

        <nav aria-label={ui.navLabel} className="hidden lg:block">
          <ul className="flex items-center gap-1 text-[14px] xl:gap-2">
            {items(
              ITEMS.filter((k) => k !== "contact"),
              (on) =>
                `block border-b-2 px-2.5 py-1.5 transition-colors hover:text-paper ${on ? "border-neon text-paper" : "border-transparent text-mist"}`,
            )}
          </ul>
        </nav>

        <div className="flex items-center gap-2 md:gap-3">
          <MotionToggle />
          <LanguageSwitch section={section} />
          <a
            href="#contact"
            data-track="header_get_in_touch"
            onClick={(e) => go(e, "contact")}
            className="chamfer glitch-hover hidden border border-neon/70 bg-neon/10 px-3.5 py-1.5 font-mono text-[12px] uppercase tracking-wider text-neon-hot transition-colors hover:bg-neon hover:text-ink lg:block"
          >
            {ui.cta}
          </a>
          <button
            ref={menuBtn}
            type="button"
            data-track="header_menu"
            aria-expanded={open}
            aria-controls="mobile-menu"
            onClick={() => setOpen((o) => !o)}
            className="chamfer border border-neon/70 bg-neon/10 px-3.5 py-1.5 font-mono text-[12px] text-neon-hot transition-colors hover:bg-neon hover:text-ink lg:hidden"
          >
            {open ? ui.close : ui.menu}
          </button>
        </div>
      </div>

      <nav id="mobile-menu" aria-label={ui.navLabel} hidden={!open} className="lg:hidden">
        <ul className="chamfer mt-3 border border-line bg-panel py-2 text-lg">
          {items(
            ITEMS,
            (on) =>
              `block border-l-2 px-5 py-3 transition-colors hover:text-signal-hot ${on ? "border-neon text-paper" : "border-transparent text-mist"}`,
          )}
        </ul>
      </nav>
    </header>
  );
}
