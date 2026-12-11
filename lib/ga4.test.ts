import { describe, expect, it } from "vitest";
import { breakdownBody, describeKey, parsePropertyId, parseServiceAccount, toCounts } from "./ga4";

const KEY = { type: "service_account", client_email: "ga@proj.iam.gserviceaccount.com", private_key: "-----BEGIN PRIVATE KEY-----\nAAA\n-----END PRIVATE KEY-----\n" };

describe("parseServiceAccount", () => {
  it("reads the raw key JSON", () => {
    expect(parseServiceAccount(JSON.stringify(KEY))).toEqual({ client_email: KEY.client_email, private_key: KEY.private_key });
  });

  it("reads a base64-encoded key", () => {
    expect(parseServiceAccount(Buffer.from(JSON.stringify(KEY)).toString("base64"))?.client_email).toBe(KEY.client_email);
  });

  it("turns literal \\n in the private key into newlines", () => {
    const raw = JSON.stringify({ ...KEY, private_key: KEY.private_key.replace(/\n/g, "\\n") });
    expect(parseServiceAccount(raw)?.private_key).toBe(KEY.private_key);
  });

  it("reads a key wrapped in quotes", () => {
    expect(parseServiceAccount(`'${JSON.stringify(KEY)}'`)?.client_email).toBe(KEY.client_email);
  });

  it("reads a double-encoded key", () => {
    expect(parseServiceAccount(JSON.stringify(JSON.stringify(KEY)))?.client_email).toBe(KEY.client_email);
  });

  it("reads a key whose private_key has real line breaks (invalid JSON)", () => {
    const raw = `{\n  "type": "service_account",\n  "client_email": "${KEY.client_email}",\n  "private_key": "${KEY.private_key}"\n}`;
    expect(parseServiceAccount(raw)).toEqual({ client_email: KEY.client_email, private_key: KEY.private_key });
  });

  it("describes a bad key by shape only", () => {
    expect(describeKey("-----BEGIN PRIVATE KEY-----\nsecret")).toBe("34 chars, starts with '-', client_email: no, private_key: no");
    expect(describeKey('{"private_key":"x"}')).toContain("starts with '{', client_email: no, private_key: yes");
    expect(describeKey("secret-value")).not.toContain("secret");
  });

  it("rejects empty values and JSON that isn't a service account", () => {
    expect(parseServiceAccount(undefined)).toBeNull();
    expect(parseServiceAccount("  ")).toBeNull();
    expect(parseServiceAccount("not json")).toBeNull();
    expect(parseServiceAccount(JSON.stringify({ client_email: "x" }))).toBeNull();
  });
});

describe("parsePropertyId", () => {
  it("accepts digits, with or without the properties/ prefix", () => {
    expect(parsePropertyId("123456789")).toBe("123456789");
    expect(parsePropertyId(" properties/42 ")).toBe("42");
  });

  it("rejects a measurement id or a stream id format", () => {
    expect(parsePropertyId("G-2CNN4LR86X")).toBeNull();
    expect(parsePropertyId(undefined)).toBeNull();
  });
});

describe("toCounts", () => {
  it("maps first dimension to first metric, summing repeats and skipping (not set)", () => {
    const counts = toCounts({
      rows: [
        { dimensionValues: [{ value: "contact_email" }], metricValues: [{ value: "3" }] },
        { dimensionValues: [{ value: "contact_email" }], metricValues: [{ value: "2" }] },
        { dimensionValues: [{ value: "(not set)" }], metricValues: [{ value: "9" }] },
        { dimensionValues: [{ value: "header_terminal" }], metricValues: [{ value: "1" }] },
      ],
    });
    expect(counts).toEqual({ contact_email: 5, header_terminal: 1 });
  });

  it("is empty when GA4 returns no rows", () => {
    expect(toCounts({})).toEqual({});
  });
});

describe("breakdownBody", () => {
  it("filters one event and splits it by the custom dimension", () => {
    const body = breakdownBody("cta_click", "cta_id", 28);
    expect(body.dimensions).toEqual([{ name: "customEvent:cta_id" }]);
    expect(body.dateRanges).toEqual([{ startDate: "28daysAgo", endDate: "today" }]);
    expect(body.dimensionFilter.filter.stringFilter.value).toBe("cta_click");
  });
});
