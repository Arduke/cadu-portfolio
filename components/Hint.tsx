"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useContent } from "./Content";

type Props = {
  text: string;
  /** Where the bubble opens, so it stays inside the section (sections clip their overflow). */
  side?: "top" | "bottom";
  align?: "left" | "right";
  id: string;
};

/** Slides a bubble that would leave the screen sideways back inside it. */
function keepOnScreen(el: HTMLElement | null) {
  if (!el) return;
  const { left, right } = el.getBoundingClientRect();
  const room = document.documentElement.clientWidth - 12;
  const dx = right > room ? room - right : left < 12 ? 12 - left : 0;
  if (dx) el.style.transform = `translateX(${dx}px)`;
}

/** A "?" button that opens a short plain-language explanation next to a number. */
export default function Hint({ text, side = "top", align = "left", id }: Props) {
  const { ui } = useContent();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  const bubble = useId();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [open]);

  return (
    <span
      ref={ref}
      className="relative ml-2 inline-block align-middle"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      {/* 24px target around an 18px circle. */}
      <button
        type="button"
        data-track={`hint_${id}`}
        aria-label={ui.whatIsThis}
        aria-expanded={open}
        aria-controls={bubble}
        onClick={() => setOpen((o) => !o)}
        className="group flex size-6 items-center justify-center"
      >
        <span
          aria-hidden="true"
          className={`flex size-[18px] items-center justify-center rounded-full border font-mono text-[11px] leading-none transition-colors group-hover:bg-signal group-hover:text-ink ${open ? "border-signal bg-signal text-ink" : "border-signal/70 text-signal-hot"}`}
        >
          ?
        </span>
      </button>
      <span
        id={bubble}
        role="status"
        className={`absolute z-40 w-[min(300px,74vw)] text-left font-sans text-[14px] normal-case leading-snug tracking-normal text-paper ${side === "top" ? "bottom-full mb-2" : "top-full mt-2"} ${align === "left" ? "left-0" : "right-0"}`}
      >
        {open && (
          <span ref={keepOnScreen} className="chamfer block border border-signal/60 bg-panel p-4">
            {text}
          </span>
        )}
      </span>
    </span>
  );
}
