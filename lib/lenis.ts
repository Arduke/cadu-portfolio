import type Lenis from "lenis";

/** Shared handle so UI (e.g. the header link) can drive the smooth scroller. */
export const lenisRef: { current: Lenis | null } = { current: null };
