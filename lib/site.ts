/** Where the site is published. Change it here if it moves to its own domain. */
const PRODUCTION_URL = "https://cadu-portfolio.vercel.app";

/**
 * The public origin of the site, used for canonical URLs, Open Graph, the
 * sitemap and as the page PageSpeed Insights audits.
 *
 * Those are baked into static files at build time, and the build runs in GitHub
 * Actions, where Vercel's own variables aren't there. So a production build
 * falls back to the real address: with localhost in the canonical, Google is
 * told that the page lives somewhere it can't reach.
 */
export const siteUrl = (
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "") ||
  (process.env.NODE_ENV === "production" ? PRODUCTION_URL : "http://localhost:3000")
).replace(/\/$/, "");

export const isPublicSite = !/^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:|\/|$)/.test(siteUrl);
