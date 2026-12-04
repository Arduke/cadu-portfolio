"use client";

import { useEffect, useRef } from "react";

const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#$%&*+=<>/\\[]{}";

type Props = { text: string; className?: string };

/**
 * A heading that "decodes" the first time it scrolls into view: letters
 * flicker through random glyphs, then lock in left to right.
 *
 * Every letter is its own span and keeps its real glyph (transparent while
 * scrambling) so layout never moves; the random glyph is drawn on top by CSS
 * from a data attribute (see `.decode-ch` in globals.css). Screen readers get
 * the plain text once; the letter spans are aria-hidden. Server-rendered text
 * is the final text, so nothing is lost without JS or with reduced motion.
 */
export default function Decode({ text, className }: Props) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const chars = Array.from(el.querySelectorAll<HTMLElement>(".decode-ch"));
    let raf = 0;

    const run = () => {
      const start = performance.now();
      const STEP = 28; // ms between letters locking in
      const SPIN = 260; // ms each letter scrambles before locking
      let lastSwap = 0;
      const tick = (now: number) => {
        const t = now - start;
        const swap = now - lastSwap > 45;
        if (swap) lastSwap = now;
        let done = true;
        chars.forEach((c, i) => {
          if (t >= i * STEP + SPIN) {
            if (c.dataset.g) delete c.dataset.g;
          } else {
            done = false;
            if (swap) c.dataset.g = GLYPHS[(Math.random() * GLYPHS.length) | 0];
          }
        });
        if (!done) raf = requestAnimationFrame(tick);
      };
      chars.forEach((c) => (c.dataset.g = GLYPHS[(Math.random() * GLYPHS.length) | 0]));
      raf = requestAnimationFrame(tick);
    };

    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          io.disconnect();
          run();
        }
      },
      { threshold: 0.6 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
      chars.forEach((c) => delete c.dataset.g);
    };
  }, []);

  const words = text.split(" ");
  return (
    <span ref={ref} className={className}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {words.map((w, wi) => (
          <span key={wi}>
            <span className="decode-word">
              {Array.from(w).map((ch, ci) => (
                <span key={ci} className="decode-ch">
                  {ch}
                </span>
              ))}
            </span>
            {wi < words.length - 1 ? " " : null}
          </span>
        ))}
      </span>
    </span>
  );
}
