import { describe, expect, it } from "vitest";
import { COUNTDOWN_MS, advanceTour, dwell, paintedOnLoad } from "./tour";

const words = (n: number) => Array.from({ length: n }, () => "word").join(" ");

describe("dwell", () => {
  it("gives longer texts more time", () => {
    expect(dwell(words(60))).toBeCloseTo(25_000);
    expect(dwell(words(90))).toBeGreaterThan(dwell(words(60)));
  });

  it("stays between a minimum and a maximum", () => {
    expect(dwell("")).toBe(14_000);
    expect(dwell(words(1000))).toBe(45_000);
  });

  it("ignores symbols that nobody reads", () => {
    expect(dwell(`${words(60)} // — · ▶`)).toBe(dwell(words(60)));
  });

  it("always leaves quiet time before the countdown", () => {
    expect(dwell("")).toBeGreaterThan(COUNTDOWN_MS);
  });
});

describe("paintedOnLoad", () => {
  it("leaves out what appears once the tour has moved the page", () => {
    expect(paintedOnLoad(1e9)).toBe(true);
    const before = performance.now();
    advanceTour();
    expect(paintedOnLoad(before - 1)).toBe(true);
    expect(paintedOnLoad(performance.now() + 1)).toBe(false);
    // Later stops don't reopen the window.
    advanceTour();
    expect(paintedOnLoad(performance.now() + 1)).toBe(false);
  });
});
