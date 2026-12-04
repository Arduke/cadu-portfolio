import type Lenis from "lenis";

/** Shared handle so UI (e.g. the header link) can drive the smooth scroller. */
export const lenisRef: { current: Lenis | null } = { current: null };

export function scrollToEnd() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  if (lenisRef.current) lenisRef.current.scrollTo(max, { duration: 2.4 });
  else window.scrollTo({ top: max, behavior: "smooth" });
}
