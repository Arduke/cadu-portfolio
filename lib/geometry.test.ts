import { describe, expect, it } from "vitest";
import {
  POINTS,
  SUBPATHS,
  bend,
  dashesAt,
  frame,
  graph,
  hline,
  parallelV,
  pulse,
  resample,
  rings,
  ringsAt,
  toPath,
  vline,
  waterfall,
  type Pt,
} from "./geometry";

/** Split a path string back into its subpaths' vertices. */
function parse(d: string): Pt[][] {
  return d
    .split("M")
    .filter(Boolean)
    .map((sub) => sub.split("L").map((p) => p.split(",").map(Number) as Pt));
}

describe("resample", () => {
  it("returns exactly n points with the original endpoints", () => {
    const out = resample([[0, 0], [10, 0], [10, 10]], 21);
    expect(out).toHaveLength(21);
    expect(out[0]).toEqual([0, 0]);
    expect(out[20][0]).toBeCloseTo(10);
    expect(out[20][1]).toBeCloseTo(10);
  });

  it("spaces points evenly along the arc length", () => {
    const out = resample([[0, 0], [10, 0], [10, 10]], 5);
    const steps = out.slice(1).map((p, i) => Math.hypot(p[0] - out[i][0], p[1] - out[i][1]));
    steps.forEach((s) => expect(s).toBeCloseTo(5));
  });

  it("collapses degenerate input to a single repeated point", () => {
    expect(resample([[3, 4]], 4)).toEqual([[3, 4], [3, 4], [3, 4], [3, 4]]);
    expect(resample([[3, 4], [3, 4]], 3)).toEqual([[3, 4], [3, 4], [3, 4]]);
  });
});

describe("toPath", () => {
  it("rejects the wrong number of subpaths", () => {
    expect(() => toPath([[[0, 0], [1, 1]]])).toThrow(/Expected 4 subpaths/);
  });
});

/**
 * The morph invariant: MorphSVG maps vertex i of subpath k onto the same vertex
 * of the next shape, so EVERY keyframe must have the same structure.
 */
describe("every keyframe shape is morph-compatible", () => {
  const r = { x: 10, y: 20, w: 300, h: 200 };
  const centers: Pt[] = [[10, 10], [50, 10], [90, 10], [130, 10]];
  const shapes: Record<string, string> = {
    pulse: pulse(400, 300, 600, 80),
    hline: hline(0, 800, 300),
    bend: bend(0, 300, 400, 40, 900),
    vline: vline(400, 0, 900),
    parallelV: parallelV(400, 0, 900, 12),
    waterfall: waterfall(r),
    graph: graph(r),
    frame: frame(r),
    rings: rings(200, 200, [2, 8, 16, 32]),
    dashesAt: dashesAt(centers, 6),
    ringsAt: ringsAt(centers, 24),
  };

  it.each(Object.entries(shapes))("%s keeps 4 subpaths x 96 vertices", (_name, d) => {
    const subs = parse(d);
    expect(subs).toHaveLength(SUBPATHS);
    subs.forEach((s) => {
      expect(s).toHaveLength(POINTS);
      s.forEach(([x, y]) => {
        expect(Number.isFinite(x)).toBe(true);
        expect(Number.isFinite(y)).toBe(true);
      });
    });
  });
});
