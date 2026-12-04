"use client";

import { useEffect, useRef } from "react";

/**
 * A targeting reticle that follows the mouse with live coordinates. Only for
 * fine pointers that can hover, and never with reduced motion. Moves with a
 * compositor-only transform; the native cursor stays as it is.
 */
export default function Crosshair() {
  const ref = useRef<HTMLDivElement>(null);
  const labelRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    const label = labelRef.current?.firstChild;
    if (!el || !label) return;
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (!fine.matches || reduce.matches) return;

    let x = 0;
    let y = 0;
    let raf = 0;
    const draw = () => {
      raf = 0;
      el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      label.nodeValue = `x:${String(x).padStart(4, "0")} y:${String(y).padStart(4, "0")}`;
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      x = Math.round(e.clientX);
      y = Math.round(e.clientY);
      el.style.opacity = "1";
      if (!raf) raf = requestAnimationFrame(draw);
    };
    const onLeave = () => {
      el.style.opacity = "0";
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className="crosshair pointer-events-none fixed left-0 top-0 z-[57] opacity-0 transition-opacity duration-300"
    >
      <span ref={labelRef} className="absolute left-4 top-3 whitespace-nowrap font-mono text-[10px] tracking-wider text-signal/90">
        x:0000 y:0000
      </span>
    </div>
  );
}
