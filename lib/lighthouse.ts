/** Shared between /api/lighthouse and the Lighthouse section. Types and constants only. */

export type Strategy = "mobile" | "desktop";
export type CategoryId = "performance" | "accessibility" | "best-practices" | "seo";

export const CATEGORIES: { id: CategoryId; label: string; short: string }[] = [
  { id: "performance", label: "Performance", short: "PERF" },
  { id: "accessibility", label: "Accessibility", short: "A11Y" },
  { id: "best-practices", label: "Best Practices", short: "BP" },
  { id: "seo", label: "SEO", short: "SEO" },
];

export type LighthouseReport = {
  ok: true;
  strategy: Strategy;
  /** 0–100, or null if the category didn't run. */
  scores: Record<CategoryId, number | null>;
  /** ISO time of the audit, as reported by Lighthouse. */
  fetchTime: string;
  url: string;
  lighthouseVersion: string;
  /** Lab metrics from the same run: LCP and TBT in ms, CLS unitless. */
  lab: { lcp: number | null; cls: number | null; tbt: number | null };
  /** True when served from cache rather than a fresh run. */
  cached: boolean;
};

export type LighthouseError = {
  ok: false;
  code: "no-key" | "local" | "quota" | "upstream";
  error: string;
};

export type LighthouseResponse = LighthouseReport | LighthouseError;
