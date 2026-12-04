/**
 * Shared state for the fake GA4/GTM tracking mode (components/tracking/*).
 * Nothing here ever leaves the browser: events go to window.dataLayer only.
 */

export const TRACKING_KEY = "cadu:tracking";
export const TRACKING_EVENT = "cadu:tracking-change";

export type DataLayerEvent = {
  event: string;
  flow?: string;
  [key: string]: unknown;
};

declare global {
  interface Window {
    dataLayer?: unknown[];
  }
}

export function isTrackingDisabled(): boolean {
  try {
    return localStorage.getItem(TRACKING_KEY) === "off";
  } catch {
    return false;
  }
}

/** Persist the choice and tell the tracking gate (and the terminal) about it. */
export function setTrackingDisabled(off: boolean) {
  try {
    if (off) localStorage.setItem(TRACKING_KEY, "off");
    else localStorage.removeItem(TRACKING_KEY);
  } catch {
    /* private mode: the choice lasts for this page only */
  }
  window.dispatchEvent(new CustomEvent(TRACKING_EVENT, { detail: { off } }));
}

export function pushDataLayer(e: DataLayerEvent) {
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push(e);
}

/** 32-bit FNV-1a, printed as 8 hex digits. */
function fnv1a(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

/**
 * Stable id for an element: a hash of its DOM path (tag + position among
 * same-tag siblings, up to <body>). The same element gets the same id on
 * every visit as long as the markup doesn't change.
 */
export function elementId(el: Element): string {
  const parts: string[] = [];
  let node: Element | null = el;
  while (node && node !== document.body) {
    const tag = node.tagName.toLowerCase();
    let i = 1;
    for (let sib = node.previousElementSibling; sib; sib = sib.previousElementSibling) {
      if (sib.tagName === node.tagName) i++;
    }
    parts.unshift(`${tag}:${i}`);
    node = node.parentElement;
  }
  return `el_${fnv1a(parts.join(">"))}`;
}

/** Explicit data-flow wins; otherwise the nearest section. */
export function flowOf(el: Element): string {
  const explicit = el.closest<HTMLElement>("[data-flow]");
  if (explicit?.dataset.flow) return explicit.dataset.flow;
  const section = el.closest<HTMLElement>("[data-section]");
  return section?.dataset.section ?? "global";
}

/** HH:MM:SS.mmm in local time. */
export function clock(d = new Date()): string {
  const p = (n: number, l = 2) => String(n).padStart(l, "0");
  return `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}.${p(d.getMilliseconds(), 3)}`;
}
