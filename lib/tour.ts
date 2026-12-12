import type { SectionKey } from "./nav";

/**
 * Hands-free tour (components/tour): when nobody touches the page for longer
 * than its text takes to read, it glides on to the next stop by itself.
 * <Experience> knows the stops and registers `tour`; the timer only uses these.
 */

/** A resting place of the page: a section, or one of the two states of Core and Cases. */
export type Stop = { key: SectionKey; step: number; next: SectionKey | null };
type Tour = { stop: () => Stop | null; advance: () => void };

let tour: Tour | null = null;
export const registerTour = (t: Tour | null) => {
  tour = t;
};
/** Where the page rests now; null while it is moving between stops. */
export const currentStop = () => tour?.stop() ?? null;
export const advanceTour = () => {
  movedAt = Math.min(movedAt, performance.now());
  tour?.advance();
};

let movedAt = Infinity;
/**
 * Whether something was painted while the page was still loading, and not
 * because the tour scrolled to it. Browsers stop reporting the Largest
 * Contentful Paint when a visitor scrolls, but not when a script does.
 */
export const paintedOnLoad = (startTime: number) => startTime < movedAt;

/** The countdown on screen before the page moves. */
export const COUNTDOWN_MS = 6000;

/** An unhurried reader does about 180 words a minute; add time to look around first. */
const MS_PER_WORD = 60_000 / 180;
const LOOK_MS = 5000;
const MIN_MS = 14_000;
const MAX_MS = 45_000;

/** How long a stop waits for the visitor, countdown included. */
export function dwell(text: string): number {
  const words = text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
  return Math.min(MAX_MS, Math.max(MIN_MS, LOOK_MS + words * MS_PER_WORD));
}
