import { NextResponse } from "next/server";
import { CATEGORIES, type LighthouseError, type LighthouseReport, type Strategy } from "@/lib/lighthouse";
import { isPublicSite, siteUrl } from "@/lib/site";

/**
 * GET /api/lighthouse?strategy=mobile|desktop[&fresh=1]
 *
 * Audits the public site with the PageSpeed Insights API. The API key stays on
 * the server (env PSI_API_KEY). Normal requests are cached for 24 h in the
 * Next data cache; `fresh=1` ("run now") skips the cache but is throttled per
 * server instance so a busy page can't burn the API quota.
 */

export const maxDuration = 60;

const PSI = "https://www.googleapis.com/pagespeedonline/v5/runPagespeed";
const DAY = 86400;
const FRESH_COOLDOWN_MS = 5 * 60 * 1000;

// Ask only for what the page shows: a full PSI response is several MB (too big
// for the data cache), this is a few hundred bytes.
const FIELDS = [
  "lighthouseResult(fetchTime,finalDisplayedUrl,lighthouseVersion",
  `categories(${CATEGORIES.map((c) => `${c.id}/score`).join(",")})`,
  "audits(largest-contentful-paint/numericValue,cumulative-layout-shift/numericValue,total-blocking-time/numericValue))",
].join(",");

const lastFresh = new Map<Strategy, { at: number; report: LighthouseReport }>();

type PsiResult = {
  lighthouseResult?: {
    fetchTime?: string;
    finalDisplayedUrl?: string;
    lighthouseVersion?: string;
    categories?: Record<string, { score?: number | null }>;
    audits?: Record<string, { numericValue?: number }>;
  };
};

function fail(code: LighthouseError["code"], error: string, status: number) {
  return NextResponse.json<LighthouseError>({ ok: false, code, error }, { status, headers: { "Cache-Control": "no-store" } });
}

function trim(data: PsiResult, strategy: Strategy, cached: boolean): LighthouseReport {
  const lh = data.lighthouseResult ?? {};
  const score = (id: string) => {
    const s = lh.categories?.[id]?.score;
    return typeof s === "number" ? Math.round(s * 100) : null;
  };
  const audit = (id: string) => {
    const v = lh.audits?.[id]?.numericValue;
    return typeof v === "number" ? v : null;
  };
  return {
    ok: true,
    strategy,
    scores: {
      performance: score("performance"),
      accessibility: score("accessibility"),
      "best-practices": score("best-practices"),
      seo: score("seo"),
    },
    fetchTime: lh.fetchTime ?? new Date().toISOString(),
    url: lh.finalDisplayedUrl ?? `${siteUrl}/`,
    lighthouseVersion: lh.lighthouseVersion ?? "",
    lab: { lcp: audit("largest-contentful-paint"), cls: audit("cumulative-layout-shift"), tbt: audit("total-blocking-time") },
    cached,
  };
}

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const strategy: Strategy = sp.get("strategy") === "desktop" ? "desktop" : "mobile";
  const fresh = sp.get("fresh") === "1";

  const key = process.env.PSI_API_KEY;
  if (!key) return fail("no-key", "PSI_API_KEY is not set on the server", 503);
  if (!isPublicSite) return fail("local", `PageSpeed Insights can't reach ${siteUrl}; set NEXT_PUBLIC_SITE_URL`, 503);

  if (fresh) {
    const hit = lastFresh.get(strategy);
    if (hit && Date.now() - hit.at < FRESH_COOLDOWN_MS) {
      return NextResponse.json({ ...hit.report, cached: true }, { headers: { "Cache-Control": "no-store" } });
    }
  }

  const params = new URLSearchParams({ url: `${siteUrl}/`, strategy, key });
  for (const c of CATEGORIES) params.append("category", c.id.toUpperCase().replace("-", "_"));

  const run = (withFields: boolean, cacheable: boolean) => {
    const p = new URLSearchParams(params);
    if (withFields) p.set("fields", FIELDS);
    return fetch(`${PSI}?${p}`, cacheable ? { next: { revalidate: DAY } } : { cache: "no-store" });
  };

  let res: Response;
  try {
    res = await run(true, !fresh);
    // If the API ever rejects the field mask, fall back to the full response (uncached).
    if (res.status === 400) res = await run(false, false);
  } catch {
    return fail("upstream", "PageSpeed Insights did not answer", 502);
  }
  if (res.status === 429) return fail("quota", "PageSpeed Insights quota reached, try again later", 429);
  if (!res.ok) return fail("upstream", `PageSpeed Insights answered ${res.status}`, 502);

  const report = trim((await res.json()) as PsiResult, strategy, !fresh);
  if (fresh) lastFresh.set(strategy, { at: Date.now(), report });

  return NextResponse.json(report, {
    headers: { "Cache-Control": fresh ? "no-store" : "public, s-maxage=3600, stale-while-revalidate=86400" },
  });
}
