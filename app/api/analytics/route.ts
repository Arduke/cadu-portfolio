import { NextResponse } from "next/server";
import {
  type AnalyticsError,
  type AnalyticsReport,
  REALTIME_BODY,
  accessToken,
  breakdownBody,
  describeKey,
  parsePropertyId,
  parseServiceAccount,
  runReport,
  toCounts,
} from "@/lib/ga4";

/**
 * GET /api/analytics
 *
 * Reads this site's own GA4 property back: active users and events of the last
 * 30 minutes (Realtime API), plus clicks per cta_id and views per component of
 * the last 28 days (Data API). Credentials stay on the server:
 * GA_SERVICE_ACCOUNT_KEY (the key JSON) and GA_PROPERTY_ID.
 *
 * The CDN keeps an answer for 30 s; a warm instance also keeps it in memory.
 */

const RANGE_DAYS = 28;
const MEMO_MS = 20_000;

let memo: { at: number; report: AnalyticsReport } | null = null;

const HEADERS = { "Cache-Control": "public, s-maxage=30, stale-while-revalidate=120" };

function fail(code: AnalyticsError["code"], error: string, status: number) {
  return NextResponse.json<AnalyticsError>({ ok: false, code, error }, { status, headers: { "Cache-Control": "no-store" } });
}

export async function GET() {
  if (memo && Date.now() - memo.at < MEMO_MS) return NextResponse.json(memo.report, { headers: HEADERS });

  const raw = process.env.GA_SERVICE_ACCOUNT_KEY;
  if (!raw) return fail("no-key", "GA_SERVICE_ACCOUNT_KEY is not set on the server", 503);
  const sa = parseServiceAccount(raw);
  if (!sa) return fail("bad-key", `GA_SERVICE_ACCOUNT_KEY is not a service account key JSON (${describeKey(raw)})`, 503);
  const property = parsePropertyId(process.env.GA_PROPERTY_ID);
  if (!property) return fail("no-property", "GA_PROPERTY_ID is not set (Admin → Property details, digits only)", 503);

  let bearer: string;
  try {
    bearer = await accessToken(sa);
  } catch (e) {
    console.error("[analytics]", e);
    return fail("upstream", "Google refused the service account key", 502);
  }

  // The breakdowns fail on their own when a custom dimension isn't registered yet.
  const [realtime, clicks, views] = await Promise.allSettled([
    runReport("runRealtimeReport", property, bearer, REALTIME_BODY),
    runReport("runReport", property, bearer, breakdownBody("cta_click", "cta_id", RANGE_DAYS)),
    runReport("runReport", property, bearer, breakdownBody("component_view", "component", RANGE_DAYS)),
  ]);

  if (realtime.status === "rejected") {
    console.error("[analytics]", realtime.reason);
    return fail("upstream", "GA4 did not answer (is the service account a Viewer on the property?)", 502);
  }
  for (const r of [clicks, views]) if (r.status === "rejected") console.warn("[analytics]", r.reason);

  const total = realtime.value.totals?.[0]?.metricValues ?? [];
  const report: AnalyticsReport = {
    ok: true,
    realtime: {
      events: Number(total[0]?.value ?? 0),
      activeUsers: Number(total[1]?.value ?? 0),
      byEvent: toCounts(realtime.value),
    },
    clicks: clicks.status === "fulfilled" ? toCounts(clicks.value) : null,
    views: views.status === "fulfilled" ? toCounts(views.value) : null,
    rangeDays: RANGE_DAYS,
    fetchedAt: new Date().toISOString(),
  };
  memo = { at: Date.now(), report };
  return NextResponse.json(report, { headers: HEADERS });
}
