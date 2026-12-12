/** The ad lab (components/adlab): opening it, reading the real ad load, and the simulated auction. */

export const AD_LAB_EVENT = "cadu:ad-lab-open";
export function openAdLab() {
  window.dispatchEvent(new Event(AD_LAB_EVENT));
}

/* ---------------- Real load: Resource Timing entries grouped into steps ---------------- */

export const STEPS = ["tag", "engine", "config", "request", "frame", "quality", "draw"] as const;
export type Step = (typeof STEPS)[number];

export type Span = { start: number; end: number };
export type Timing = { name: string; startTime: number; responseEnd: number; transferSize: number };

/** Which step of an ad load a request belongs to; null for the ones not worth a row. */
export function stepOf(url: string): Step | null {
  if (/\/tag\/js\/gpt\.js/.test(url)) return "tag";
  if (/\/pubads_impl/.test(url)) return "engine";
  if (/\/ppub_config|\/managed\/dict\//.test(url)) return "config";
  if (/\/gampad\/ads/.test(url)) return "request";
  if (/safeframe/.test(url)) return "frame";
  if (/adtrafficquality|\/sodar/.test(url)) return "quality";
  return null;
}

export type Load = {
  /** Milliseconds from the start of the run to the ad's own load event. */
  total: number;
  rows: { step: Step; spans: Span[] }[];
  slowest: Step;
  slowestMs: number;
  /** Bytes over the network, for the servers that disclose it. 0 when everything came from the cache. */
  bytes: number;
};

/**
 * Turns the frame's requests into rows, all relative to `t0` (the moment the
 * script tag was added). `loaded` is GPT's slotOnload. From Google's answer until
 * then, the ad's own files load inside a cross-origin frame this page can't look
 * into, so that gap is the "draw" step. (slotRenderEnded would mark its start,
 * but it can arrive after slotOnload.)
 */
export function readLoad(entries: Timing[], t0: number, loaded: number): Load {
  const total = loaded - t0;
  const byStep = new Map<Step, Span[]>();
  let bytes = 0;
  for (const e of entries) {
    const step = stepOf(e.name);
    // Requests that began after the ad was up (the quality pings) are not part of the wait.
    if (!step || e.startTime < t0 || e.startTime >= loaded || e.responseEnd < e.startTime) continue;
    bytes += e.transferSize;
    const span = { start: e.startTime - t0, end: Math.min(e.responseEnd, loaded) - t0 };
    byStep.set(step, [...(byStep.get(step) ?? []), span]);
  }
  const answered = Math.max(0, ...(byStep.get("request") ?? []).map((s) => s.end));
  byStep.set("draw", [{ start: answered, end: total }]);
  const rows = STEPS.filter((s) => byStep.has(s)).map((step) => ({ step, spans: byStep.get(step)! }));
  const longest = (spans: Span[]) => Math.max(...spans.map((s) => s.end - s.start));
  const slowest = rows.reduce((a, b) => (longest(b.spans) > longest(a.spans) ? b : a));
  return { total, rows, slowest: slowest.step, slowestMs: longest(slowest.spans), bytes };
}

/* ---------------- Simulated auction ---------------- */

/** Made-up companies. Real bids need contracts with ad exchanges, and Google runs its own on its servers. */
export const BIDDERS = ["NeonBid", "Grid DSP", "Kumo Ads", "Pixel Norte", "Volt Media"];

/** How long the page waits for bids, as header bidding setups do. */
export const BID_TIMEOUT = 900;

export type Bid = {
  bidder: string;
  ms: number;
  /** US$ per thousand impressions; null when the bidder passes. */
  cpm: number | null;
  late: boolean;
};
export type Auction = {
  bids: Bid[];
  winner: Bid | null;
  /** The best offer lost for arriving late, when it would have won. */
  missed: Bid | null;
};

/** One first-price auction: the highest bid that arrives in time wins and pays what it offered. */
export function runAuction(random: () => number = Math.random): Auction {
  const bids = BIDDERS.map((bidder): Bid => {
    const ms = Math.round(120 + random() * 1000);
    const cpm = random() < 0.12 ? null : Math.round((0.5 + random() * 5) * 100) / 100;
    return { bidder, ms, cpm, late: ms > BID_TIMEOUT };
  });
  const best = (list: Bid[]) => list.reduce<Bid | null>((a, b) => (b.cpm !== null && b.cpm > (a?.cpm ?? 0) ? b : a), null);
  const winner = best(bids.filter((b) => !b.late));
  const late = best(bids.filter((b) => b.late));
  return { bids, winner, missed: late && late.cpm! > (winner?.cpm ?? 0) ? late : null };
}
