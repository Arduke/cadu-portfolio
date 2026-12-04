/**
 * The public origin of the site, used for canonical URLs, Open Graph, the
 * sitemap and as the page PageSpeed Insights audits.
 * Set NEXT_PUBLIC_SITE_URL in production (e.g. https://your-domain.com).
 * On Vercel the production domain is picked up automatically.
 */
export const siteUrl = (
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "") ||
  "http://localhost:3000"
).replace(/\/$/, "");

export const isPublicSite = !/^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:|\/|$)/.test(siteUrl);
