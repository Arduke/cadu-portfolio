import type { RefObject } from "react";

type Props = {
  svgRef: RefObject<SVGSVGElement | null>;
  pathRef: RefObject<SVGPathElement | null>;
  pulseRef: RefObject<SVGGElement | null>;
  packetRef: RefObject<SVGUseElement | null>;
};

/**
 * The Performance Thread: one <path> in <defs>, rendered several times via
 * <use> (wide halo, mid glow, hot core, data packet). Layered strokes give the
 * neon look without an SVG blur filter, which would cost a full-viewport
 * repaint every frame.
 *
 * The neon runs magenta → cyan diagonally across the screen. The gradient is
 * in user space (viewport pixels) so it still paints on perfectly straight
 * segments, whose bounding box has zero height.
 *
 * pathLength="1000" normalises the dash pattern, so the packet keeps the same
 * relative size whatever shape the thread has morphed into.
 */
export default function Thread({ svgRef, pathRef, pulseRef, packetRef }: Props) {
  return (
    <svg
      ref={svgRef}
      aria-hidden="true"
      className="pointer-events-none fixed left-0 top-0 z-0 h-svh w-full"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <defs>
        <linearGradient id="neon" gradientUnits="userSpaceOnUse" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0" stopColor="#ff2a6d" />
          <stop offset="0.55" stopColor="#b84dff" />
          <stop offset="1" stopColor="#05d9e8" />
        </linearGradient>
        <linearGradient id="neon-hot" gradientUnits="userSpaceOnUse" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0" stopColor="#ff9fbf" />
          <stop offset="0.55" stopColor="#dcb2ff" />
          <stop offset="1" stopColor="#a6fbff" />
        </linearGradient>
        <path id="thread" ref={pathRef} pathLength={1000} />
      </defs>
      <g ref={pulseRef}>
        <use href="#thread" stroke="url(#neon)" strokeOpacity={0.09} strokeWidth={16} />
        <use href="#thread" stroke="url(#neon)" strokeOpacity={0.4} strokeWidth={4.5} />
        <use href="#thread" stroke="url(#neon-hot)" strokeWidth={1.6} />
        <use
          ref={packetRef}
          href="#thread"
          stroke="#ffffff"
          strokeWidth={3}
          strokeDasharray="7 993"
          strokeDashoffset={0}
        />
      </g>
    </svg>
  );
}
