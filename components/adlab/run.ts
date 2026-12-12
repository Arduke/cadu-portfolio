import { type Load, readLoad } from "@/lib/ad-lab";

/**
 * Google's public sample ad: it fills without an account. `limitedAds` (served
 * from pagead2.googlesyndication.com) is Google's mode without ad cookies.
 */
const GPT = "https://pagead2.googlesyndication.com/tag/js/gpt.js";
const UNIT = "/6355419/Travel/Europe/France/Paris";
const GIVE_UP_MS = 10_000;
/** The browser files some entries (the ad request, long tasks) only a moment after the ad is up. */
const SETTLE_MS = 300;

/* The small part of googletag used here. */
type PubAds = {
  setPrivacySettings(s: { limitedAds: boolean }): void;
  addEventListener(type: string, f: (e: { isEmpty?: boolean }) => void): void;
};
type Googletag = {
  cmd: (() => void)[];
  pubads(): PubAds;
  defineSlot(unit: string, size: [number, number], id: string): { addService(p: PubAds): void };
  enableServices(): void;
  display(id: string): void;
};
type AdWindow = Window & typeof globalThis & { googletag: Googletag };

export type AdEvent =
  /** `stall` is the longest freeze of the page's main thread, or null if the browser can't tell. */
  | { type: "loaded"; load: Load; stall: number | null }
  | { type: "seen"; ms: number }
  | { type: "error"; why: AdError };

export type AdError = "blocked" | "empty" | "timeout" | "offline";

/**
 * Loads one ad in `frame` (public/ad-lab.html) and reports what it measured.
 * A frame per run keeps Google's scripts out of this page, makes every run
 * start from zero, and lets closing the lab throw all of it away.
 */
export function runAd(frame: HTMLIFrameElement, emit: (e: AdEvent) => void): () => void {
  const w = frame.contentWindow as AdWindow;
  // If the frame's own page didn't load, the browser puts its error page there, which can't be read.
  if (!frame.contentDocument) {
    emit({ type: "error", why: "offline" });
    return () => {};
  }
  const now = () => w.performance.now();
  const t0 = now();
  let over = false;

  // Same-origin frames share this thread, so their long tasks are reported here too.
  const canSeeStalls = PerformanceObserver.supportedEntryTypes?.includes("longtask");
  let stall = 0;
  const onStalls = (list: PerformanceEntryList) => list.forEach((e) => (stall = Math.max(stall, e.duration)));
  const observer = canSeeStalls ? new PerformanceObserver((l) => onStalls(l.getEntries())) : null;
  observer?.observe({ type: "longtask" });

  const stop = () => {
    over = true;
    window.clearTimeout(timer);
    observer?.disconnect();
  };
  const fail = (why: AdError) => {
    if (over) return;
    stop();
    emit({ type: "error", why });
  };
  let timer = window.setTimeout(() => fail("timeout"), GIVE_UP_MS);

  w.googletag = { cmd: [] } as unknown as Googletag;
  w.googletag.cmd.push(() => {
    const g = w.googletag;
    const ads = g.pubads();
    ads.setPrivacySettings({ limitedAds: true });
    ads.addEventListener("slotRenderEnded", (e) => {
      if (e.isEmpty) fail("empty");
    });
    ads.addEventListener("slotOnload", () => {
      const loaded = now();
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (over) return;
        const entries = w.performance.getEntriesByType("resource") as PerformanceResourceTiming[];
        if (observer) onStalls(observer.takeRecords());
        stop();
        emit({ type: "loaded", load: readLoad(entries, t0, loaded), stall: canSeeStalls ? stall : null });
      }, SETTLE_MS);
    });
    ads.addEventListener("impressionViewable", () => emit({ type: "seen", ms: now() - t0 }));
    g.defineSlot(UNIT, [300, 250], "ad").addService(ads);
    g.enableServices();
    g.display("ad");
  });

  const script = w.document.createElement("script");
  script.async = true;
  script.src = GPT;
  script.onerror = () => fail("blocked");
  w.document.head.append(script);

  return stop;
}
