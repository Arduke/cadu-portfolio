/**
 * The real Google Analytics 4 tag (gtag.js) and the events this site sends to it.
 *
 * - `cta_click`      { cta_id, section }    for every element with data-track="<id>"
 * - `component_view` { component }          once per page for each [data-section] and [data-track-view]
 *
 * To break those down by cta_id / component in reports (and in /api/analytics),
 * both params are registered in GA4 as event-scoped custom dimensions.
 */

export const GA_ID = "G-2CNN4LR86X";

/** Fired on window after every event this site sends, so the page can count it at once. */
export const GA_SENT_EVENT = "cadu:ga-sent";

export type GaSent = { event: string; id?: string };

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
  }
}

/** Queue gtag commands on window.dataLayer; gtag.js replays them once it loads. */
export function initGtag() {
  if (window.gtag) return;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag() {
    // gtag.js only reads Arguments objects from the dataLayer, not arrays.
    // eslint-disable-next-line prefer-rest-params
    window.dataLayer!.push(arguments);
  };
  window.gtag("js", new Date());
  window.gtag("config", GA_ID);
}

export function loadGtagScript() {
  if (document.querySelector(`script[src*="gtag/js?id=${GA_ID}"]`)) return;
  const s = document.createElement("script");
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;
  document.head.append(s);
}

/** Stops (or resumes) sending, e.g. after the visitor hits [ disable ]. */
export function setGaDisabled(off: boolean) {
  (window as unknown as Record<string, boolean>)[`ga-disable-${GA_ID}`] = off;
}

export function track(event: string, params: Record<string, string | number>, id?: string) {
  window.gtag?.("event", event, params);
  window.dispatchEvent(new CustomEvent<GaSent>(GA_SENT_EVENT, { detail: { event, id } }));
}
