/**
 * The visitor's "pause animations" choice. It stops everything that moves by
 * itself (CSS loops via html[data-motion="off"], and the hero pulse); motion
 * that follows the scrollbar stays, since the visitor drives it.
 */
const KEY = "cadu:motion";
const subs = new Set<() => void>();

export const isMotionPaused = () => document.documentElement.dataset.motion === "off";

export function setMotionPaused(paused: boolean) {
  if (paused) document.documentElement.dataset.motion = "off";
  else delete document.documentElement.dataset.motion;
  try {
    if (paused) localStorage.setItem(KEY, "off");
    else localStorage.removeItem(KEY);
  } catch {
    /* private mode: the choice lasts for this page only */
  }
  subs.forEach((f) => f());
}

export function restoreMotion() {
  try {
    if (localStorage.getItem(KEY) === "off") setMotionPaused(true);
  } catch {
    /* no storage */
  }
}

export const subscribeMotion = (f: () => void) => {
  subs.add(f);
  return () => void subs.delete(f);
};
