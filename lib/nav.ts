/**
 * Jumping between the pinned sections, and knowing which one is on screen.
 * <Experience> owns the scroll positions and registers `go`; the menu, the
 * terminal and keyboard focus only use the functions here.
 */

export const SECTIONS = ["hero", "value", "core", "cases", "lighthouse", "pipeline", "contact"] as const;
export type SectionKey = (typeof SECTIONS)[number];
export const isSection = (s: string): s is SectionKey => (SECTIONS as readonly string[]).includes(s);

type Go = (key: SectionKey, instant?: boolean) => void;
let go: Go | null = null;
export const registerGo = (f: Go | null) => {
  go = f;
};
export const goToSection: Go = (key, instant) => go?.(key, instant);

let current: SectionKey = "hero";
const subs = new Set<() => void>();
export const setCurrentSection = (key: SectionKey) => {
  if (key === current) return;
  current = key;
  subs.forEach((f) => f());
};
export const subscribeSection = (f: () => void) => {
  subs.add(f);
  return () => void subs.delete(f);
};
export const getCurrentSection = () => current;
