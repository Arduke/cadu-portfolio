/**
 * Geometry for "The Performance Thread".
 *
 * Every keyframe of the thread is ONE SVG path made of exactly SUBPATHS open
 * polylines, each resampled to exactly POINTS vertices. Because every shape
 * has an identical structure, MorphSVG maps vertex i of subpath k onto vertex i
 * of subpath k in the next shape — the line bends and slides into each new
 * form instead of popping or re-ordering.
 *
 * All coordinates are in viewport pixels (the SVG viewBox is set to the
 * window size), so shapes can be built straight from DOM anchor rectangles.
 */

export type Pt = [number, number];
export type Rect = { x: number; y: number; w: number; h: number };

export const SUBPATHS = 4;
export const POINTS = 96;

/** Resample a polyline to `n` points evenly spaced along its arc length. */
export function resample(poly: Pt[], n = POINTS): Pt[] {
  const first = poly[0];
  if (poly.length < 2) return Array.from({ length: n }, () => [first[0], first[1]] as Pt);

  const seg: number[] = [];
  let total = 0;
  for (let i = 1; i < poly.length; i++) {
    const l = Math.hypot(poly[i][0] - poly[i - 1][0], poly[i][1] - poly[i - 1][1]);
    seg.push(l);
    total += l;
  }
  if (total === 0) return Array.from({ length: n }, () => [first[0], first[1]] as Pt);

  const out: Pt[] = [];
  let j = 0;
  let acc = 0;
  for (let i = 0; i < n; i++) {
    const target = (i / (n - 1)) * total;
    while (j < seg.length - 1 && acc + seg[j] < target) {
      acc += seg[j];
      j++;
    }
    const t = seg[j] === 0 ? 0 : Math.min(1, Math.max(0, (target - acc) / seg[j]));
    const a = poly[j];
    const b = poly[j + 1];
    out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
  return out;
}

/** Turn SUBPATHS polylines into one path string. */
export function toPath(subs: Pt[][]): string {
  if (subs.length !== SUBPATHS) throw new Error(`Expected ${SUBPATHS} subpaths, got ${subs.length}`);
  return subs
    .map((s) => "M" + resample(s).map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join("L"))
    .join("");
}

const repeat = (poly: Pt[]): Pt[][] => Array.from({ length: SUBPATHS }, () => poly);

/* ------------------------------------------------------------------ */
/* Keyframe shapes                                                     */
/* ------------------------------------------------------------------ */

/**
 * Hero: an oscilloscope trace — three heartbeats of signal. The four subpaths
 * are echoes at decreasing amplitude, like phosphor persistence on a CRT.
 */
export function pulse(cx: number, cy: number, w: number, amp: number): string {
  const beats = 3;
  const x0 = cx - w / 2;
  // [u along the beat, v amplitude] — negative v goes up.
  const beat: Pt[] = [
    [0, 0], [0.12, 0], [0.18, -0.12], [0.24, 0], [0.36, 0], [0.4, 0.12],
    [0.45, -1], [0.51, 0.45], [0.56, 0], [0.68, 0], [0.76, -0.22], [0.84, 0], [1, 0],
  ];
  const echoes = [1, 0.68, 0.42, 0.22];
  return toPath(
    echoes.map((e) => {
      const pts: Pt[] = [];
      for (let b = 0; b < beats; b++) {
        beat.forEach(([u, v], i) => {
          if (b > 0 && i === 0) return;
          pts.push([x0 + ((b + u) / beats) * w, cy + v * amp * e]);
        });
      }
      return pts;
    }),
  );
}

/** A straight horizontal line (all subpaths coincide). */
export function hline(x0: number, x1: number, y: number): string {
  return toPath(repeat([[x0, y], [x1, y]]));
}

/**
 * Intermediate between the hero divider and the vertical timeline: the line
 * runs horizontally, turns a rounded corner, and drops downward.
 */
export function bend(x0: number, y: number, cx: number, r: number, yEnd: number): string {
  const pts: Pt[] = [[x0, y], [cx - r, y]];
  for (let i = 1; i <= 12; i++) {
    const th = (i / 12) * (Math.PI / 2);
    pts.push([cx - r + r * Math.sin(th), y + r - r * Math.cos(th)]);
  }
  pts.push([cx, yEnd]);
  return toPath(repeat(pts));
}

/** Vertical timeline splitting the screen in two. */
export function vline(x: number, y0: number, y1: number): string {
  return toPath(repeat([[x, y0], [x, y1]]));
}

/** The vertical line separating into three parallel strands (+ one centred). */
export function parallelV(x: number, y0: number, y1: number, gap: number): string {
  return toPath([-gap, 0, gap, 0].map((o) => [[x + o, y0], [x + o, y1]] as Pt[]));
}

/** Row geometry shared by the waterfall SVG and its HTML labels. */
export const WATERFALL_ROWS: { y: number; from: number; to: number }[] = [
  { y: 0.2, from: 0.02, to: 0.5 },
  { y: 0.42, from: 0.07, to: 0.74 },
  { y: 0.64, from: 0.12, to: 0.94 },
];
export const WATERFALL_AXIS_Y = 0.86;

/** Network waterfall: three parallel requests over a time axis. */
export function waterfall(r: Rect): string {
  const bars = WATERFALL_ROWS.map(
    ({ y, from, to }) => [[r.x + from * r.w, r.y + y * r.h], [r.x + to * r.w, r.y + y * r.h]] as Pt[],
  );
  const axis: Pt[] = [[r.x, r.y + WATERFALL_AXIS_Y * r.h], [r.x + r.w, r.y + WATERFALL_AXIS_Y * r.h]];
  return toPath([...bars, axis]);
}

export const GRAPH_BUDGET_Y = 0.3;

/**
 * Frame-time graph: a smooth parametric curve sitting well under the
 * 16.7 ms frame budget, plus the budget line and both axes.
 */
export function graph(r: Rect): string {
  const wave: Pt[] = [];
  for (let i = 0; i <= 80; i++) {
    const t = i / 80;
    const v = 0.7 + 0.07 * Math.sin(t * Math.PI * 6) + 0.04 * Math.sin(t * Math.PI * 17 + 1) - 0.1 * Math.exp(-((t - 0.62) ** 2) / 0.002);
    wave.push([r.x + t * r.w, r.y + v * r.h]);
  }
  const budget: Pt[] = [[r.x, r.y + GRAPH_BUDGET_Y * r.h], [r.x + r.w, r.y + GRAPH_BUDGET_Y * r.h]];
  const xAxis: Pt[] = [[r.x, r.y + r.h], [r.x + r.w, r.y + r.h]];
  const yAxis: Pt[] = [[r.x, r.y + r.h], [r.x, r.y]];
  return toPath([wave, budget, xAxis, yAxis]);
}

/**
 * Chamfered container. The four subpaths are the four edges, drawn head to
 * tail clockwise, so frame-to-frame morphs keep every corner matched.
 */
export function frame(r: Rect, c = 18): string {
  const x0 = r.x, y0 = r.y, x1 = r.x + r.w, y1 = r.y + r.h;
  return toPath([
    [[x0 + c, y0], [x1, y0]],
    [[x1, y0], [x1, y1 - c], [x1 - c, y1]],
    [[x1 - c, y1], [x0, y1]],
    [[x0, y1], [x0, y0 + c], [x0 + c, y0]],
  ]);
}

/**
 * Pipeline graph: the four edges between five stage boxes, drawn like the
 * GitHub Actions graph. Each edge leaves box k, runs to the midpoint of the gap,
 * turns, and enters box k+1. Boxes side by side connect right edge → left edge;
 * stacked boxes (narrow screens) connect bottom → top.
 */
export function connectors(boxes: Rect[]): string {
  if (boxes.length !== SUBPATHS + 1) throw new Error(`Expected ${SUBPATHS + 1} boxes, got ${boxes.length}`);
  return toPath(
    boxes.slice(0, SUBPATHS).map((a, i) => {
      const b = boxes[i + 1];
      const ax = a.x + a.w / 2, ay = a.y + a.h / 2;
      const bx = b.x + b.w / 2, by = b.y + b.h / 2;
      if (Math.abs(bx - ax) >= Math.abs(by - ay)) {
        const x0 = a.x + a.w, x1 = b.x, mx = (x0 + x1) / 2;
        return [[x0, ay], [mx, ay], [mx, by], [x1, by]] as Pt[];
      }
      const y0 = a.y + a.h, y1 = b.y, my = (y0 + y1) / 2;
      return [[ax, y0], [ax, my], [bx, my], [bx, y1]] as Pt[];
    }),
  );
}

/** A circle as an open polyline (a hair short of closed, so it stays "open"). */
function circle(cx: number, cy: number, r: number): Pt[] {
  const pts: Pt[] = [];
  const steps = 72;
  const sweep = Math.PI * 2 - 0.02;
  for (let i = 0; i <= steps; i++) {
    const a = -Math.PI / 2 + (i / steps) * sweep;
    pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return pts;
}

/** Concentric rings — at radius ~1.5px this reads as a single point. */
export function rings(cx: number, cy: number, radii: number[]): string {
  return toPath(radii.slice(0, SUBPATHS).map((r) => circle(cx, cy, r)));
}

/** A short level line through each centre: the step between a frame and its rings. */
export function dashesAt(centers: Pt[], r: number): string {
  return toPath(centers.slice(0, SUBPATHS).map(([x, y]) => [[x - r, y], [x + r, y]] as Pt[]));
}

/** One ring around each social button (or Lighthouse gauge). */
export function ringsAt(centers: Pt[], r: number): string {
  return toPath(centers.slice(0, SUBPATHS).map(([x, y]) => circle(x, y, r)));
}
