import { afterEach, describe, expect, it, vi } from "vitest";

async function load(env: Record<string, string | undefined>) {
  vi.resetModules();
  for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v as string);
  return import("./site");
}

afterEach(() => vi.unstubAllEnvs());

describe("siteUrl", () => {
  it("prefers NEXT_PUBLIC_SITE_URL and strips the trailing slash", async () => {
    const { siteUrl, isPublicSite } = await load({ NEXT_PUBLIC_SITE_URL: "https://cadu.dev/" });
    expect(siteUrl).toBe("https://cadu.dev");
    expect(isPublicSite).toBe(true);
  });

  it("falls back to the Vercel production domain", async () => {
    const { siteUrl } = await load({ NEXT_PUBLIC_SITE_URL: "", VERCEL_PROJECT_PRODUCTION_URL: "cadu.vercel.app" });
    expect(siteUrl).toBe("https://cadu.vercel.app");
  });

  it("never puts localhost in a production build", async () => {
    const { siteUrl, isPublicSite } = await load({ NEXT_PUBLIC_SITE_URL: "", VERCEL_PROJECT_PRODUCTION_URL: "", NODE_ENV: "production" });
    expect(siteUrl).toBe("https://cadu-portfolio.vercel.app");
    expect(isPublicSite).toBe(true);
  });

  it("treats localhost as not public", async () => {
    const { siteUrl, isPublicSite } = await load({ NEXT_PUBLIC_SITE_URL: "", VERCEL_PROJECT_PRODUCTION_URL: "" });
    expect(siteUrl).toBe("http://localhost:3000");
    expect(isPublicSite).toBe(false);
  });
});
