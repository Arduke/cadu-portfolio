/**
 * Server-only reader for the GA4 Data API, signed with a service account.
 * No SDK: the OAuth JWT is signed with node:crypto and exchanged for a token.
 * Pure helpers (parseServiceAccount, toCounts) are tested in ga4.test.ts.
 */

import { createSign } from "node:crypto";

export type ServiceAccount = { client_email: string; private_key: string };

/** What /api/analytics answers. Counts are keyed by cta_id / component. */
export type AnalyticsReport = {
  ok: true;
  realtime: { activeUsers: number; events: number; byEvent: Record<string, number> };
  /** null when the custom dimension isn't registered in GA4 (yet). */
  clicks: Record<string, number> | null;
  views: Record<string, number> | null;
  rangeDays: number;
  fetchedAt: string;
};

export type AnalyticsError = { ok: false; code: "no-key" | "bad-key" | "no-property" | "upstream"; error: string };

export type AnalyticsResponse = AnalyticsReport | AnalyticsError;

type Row = { dimensionValues?: { value?: string }[]; metricValues?: { value?: string }[] };
export type ReportResponse = { rows?: Row[]; totals?: Row[] };

/** Drops one pair of wrapping quotes (people often paste the value as "…" or '…'). */
function unquote(s: string): string {
  const t = s.trim();
  const q = t[0];
  return (q === '"' || q === "'" || q === "`") && t.endsWith(q) && t.length > 1 ? t.slice(1, -1).trim() : t;
}

function fromJson(s: string): Partial<ServiceAccount> | null {
  try {
    let v: unknown = JSON.parse(s);
    // A key stored as a JSON string of the JSON ("{\"type\":…}").
    if (typeof v === "string") v = JSON.parse(v);
    return v && typeof v === "object" ? (v as Partial<ServiceAccount>) : null;
  } catch {
    return null;
  }
}

/** Last resort for JSON that doesn't parse, e.g. real line breaks inside private_key. */
function fromFields(s: string): Partial<ServiceAccount> | null {
  const email = s.match(/"client_email"\s*:\s*"([^"]+)"/)?.[1];
  const key = s.match(/"private_key"\s*:\s*"([\s\S]*?-----END PRIVATE KEY-----[\s\S]*?)"/)?.[1];
  return email && key ? { client_email: email, private_key: key } : null;
}

/**
 * Reads the key JSON from the env: raw, base64-encoded, wrapped in quotes,
 * double-encoded, or with the private key's line breaks pasted as real
 * newlines or as literal "\n".
 */
export function parseServiceAccount(raw: string | undefined): ServiceAccount | null {
  if (!raw?.trim()) return null;
  const text = unquote(raw);
  const decoded = /^[A-Za-z0-9+/=\s]+$/.test(text) ? Buffer.from(text, "base64").toString("utf8") : "";
  const json = fromJson(text) ?? fromJson(raw.trim()) ?? (decoded ? fromJson(decoded) : null) ?? fromFields(text) ?? fromFields(decoded);
  if (!json?.client_email || !json.private_key) return null;
  return {
    client_email: json.client_email.trim(),
    private_key: json.private_key.replace(/\\n/g, "\n").replace(/\r\n/g, "\n"),
  };
}

/**
 * Safe hint for a key that didn't parse: its shape, never its content.
 * e.g. "320 chars, starts with '-', client_email: no, private_key: yes"
 */
export function describeKey(raw: string): string {
  const t = raw.trim();
  const has = (f: string) => (t.includes(`"${f}"`) ? "yes" : "no");
  const first = /[{"'`-]/.test(t[0] ?? "") ? `'${t[0]}'` : "a letter or digit";
  return `${t.length} chars, starts with ${first}, client_email: ${has("client_email")}, private_key: ${has("private_key")}`;
}

/** "123456789" or "properties/123456789" → "123456789". */
export function parsePropertyId(raw: string | undefined): string | null {
  const m = raw?.trim().match(/^(?:properties\/)?(\d+)$/);
  return m ? m[1] : null;
}

/** First dimension → first metric, summed (GA4 can split a value across rows). */
export function toCounts(res: ReportResponse): Record<string, number> {
  const out: Record<string, number> = {};
  for (const row of res.rows ?? []) {
    const key = row.dimensionValues?.[0]?.value;
    const n = Number(row.metricValues?.[0]?.value ?? 0);
    if (!key || key === "(not set)" || !Number.isFinite(n)) continue;
    out[key] = (out[key] ?? 0) + n;
  }
  return out;
}

const b64url = (b: Buffer | string) => Buffer.from(b).toString("base64url");

let token: { value: string; exp: number; email: string } | null = null;

export async function accessToken(sa: ServiceAccount): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  if (token && token.email === sa.client_email && token.exp - 60 > now) return token.value;

  const header = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claims = b64url(
    JSON.stringify({
      iss: sa.client_email,
      scope: "https://www.googleapis.com/auth/analytics.readonly",
      aud: "https://oauth2.googleapis.com/token",
      iat: now,
      exp: now + 3600,
    }),
  );
  const signer = createSign("RSA-SHA256");
  signer.update(`${header}.${claims}`);
  const jwt = `${header}.${claims}.${b64url(signer.sign(sa.private_key))}`;

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: jwt }),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`token ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const data = (await res.json()) as { access_token: string; expires_in: number };
  token = { value: data.access_token, exp: now + data.expires_in, email: sa.client_email };
  return token.value;
}

export async function runReport(
  kind: "runReport" | "runRealtimeReport",
  property: string,
  bearer: string,
  body: object,
): Promise<ReportResponse> {
  const res = await fetch(`https://analyticsdata.googleapis.com/v1beta/properties/${property}:${kind}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${bearer}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`${kind} ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return (await res.json()) as ReportResponse;
}

/** eventCount of one event over the last `days` days, split by an event-scoped custom dimension. */
export function breakdownBody(eventName: string, param: string, days: number) {
  return {
    dateRanges: [{ startDate: `${days}daysAgo`, endDate: "today" }],
    dimensions: [{ name: `customEvent:${param}` }],
    metrics: [{ name: "eventCount" }],
    dimensionFilter: { filter: { fieldName: "eventName", stringFilter: { value: eventName } } },
    limit: 50,
  };
}

export const REALTIME_BODY = {
  dimensions: [{ name: "eventName" }],
  metrics: [{ name: "eventCount" }, { name: "activeUsers" }],
  metricAggregations: ["TOTAL"],
};
