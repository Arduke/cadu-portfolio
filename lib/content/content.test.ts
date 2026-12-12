import { describe, expect, it } from "vitest";
import en from "./en";
import { fmt } from "./index";
import pt from "./pt";

/** Every string in the tree, keyed by its path. */
function strings(node: unknown, path = ""): Record<string, string> {
  if (typeof node === "string") return { [path]: node };
  return Object.assign({}, ...Object.entries(node as object).map(([k, v]) => strings(v, `${path}.${k}`)));
}

describe("content", () => {
  const a = strings(en);
  const b = strings(pt);

  it("has the same texts in both languages, list items included", () => {
    expect(Object.keys(b)).toEqual(Object.keys(a));
  });

  it("uses the same placeholders in both languages", () => {
    const marks = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();
    for (const k of Object.keys(a)) expect([k, marks(b[k])]).toEqual([k, marks(a[k])]);
  });

  it("fills placeholders and leaves unknown ones", () => {
    expect(fmt("{n} of {total} {x}", { n: 1, total: 2 })).toBe("1 of 2 {x}");
  });
});
