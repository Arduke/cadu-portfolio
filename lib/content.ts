/**
 * All copy lives here so it can be edited without touching the motion code.
 * Replace the contact placeholders (marked TODO) with real URLs.
 */

export const hero = {
  name: "Carlos Eduardo",
  nickname: "Cadu",
  role: "Frontend engineer & web performance",
  subtitle:
    "6+ years building ultra-fast web applications, ad-loading architectures, and resilient data collection.",
};

export const value = {
  title: "Pragmatic delivery with business focus",
  body: "Balancing code quality with execution speed. Knowing what is crucial for the MVP, making trade-offs under tight deadlines, and keeping the customer satisfied.",
  speed: {
    title: "Speed of execution",
    points: ["Ship what the MVP actually needs, first.", "Make trade-offs out loud when the deadline is tight."],
  },
  quality: {
    title: "Product quality",
    points: ["Leave code the next engineer can change safely.", "Keep the customer satisfied after launch, too."],
  },
  tags: ["Pragmatic delivery", "Fast learner / SDK ready", "Business alignment"],
};

export const core = {
  title: "What happens under the browser hood",
  topics: [
    {
      title: "Web performance",
      items: ["SSR vs. CSR", "Parallel requests", "Script loading priority", "Non-blocking main thread"],
    },
    {
      title: "AdTech & monetization",
      items: ["Google Ad Manager integration", "Viewability optimization", "Smart lazy-loading of ad units"],
    },
    {
      title: "Data & analytics",
      items: ["GA4", "Google Tag Manager", "Structured dataLayers"],
    },
    {
      title: "Core tech",
      items: ["React", "React Native", "TypeScript", "Next.js"],
    },
  ],
  requests: ["document", "app.js", "gpt.js (ad slots)"],
};

export const cases = [
  {
    title: "Monetization script & media optimization",
    summary:
      "Restructured third-party tags and the Google Ad Manager loading order on a high-traffic platform to eliminate main-thread blocking while maintaining viewability.",
    points: [
      "Audited every third-party tag and the priority it loaded with",
      "Moved ad and tracking scripts off the critical rendering path",
      "Lazy-loaded below-the-fold ad units without losing viewable impressions",
    ],
    stack: ["Google Ad Manager", "GPT", "Google Tag Manager", "Core Web Vitals"],
  },
  {
    title: "High-conversion pages & rapid SDK adoption",
    summary:
      "Built presentation pages and quickly integrated internal SDKs with zero onboarding friction.",
    points: [
      "Shipped presentation pages built around a single conversion goal",
      "Picked up internal SDKs from their docs and source, not hand-holding",
      "Kept tracking consistent so every page reported into the same dataLayer",
    ],
    stack: ["Next.js", "TypeScript", "Internal SDKs", "GA4"],
  },
];

/** Fake GA4/GTM session that starts when the "Data & analytics" card shows up. */
export const tracking = {
  trigger: "Data & analytics",
  toast: "tracking session started",
  panelTitle: "dataLayer",
  disable: "[ disable ]",
  disclaimer: "simulation — GA4 only gets page views, clicks on buttons and section views",
};

/** Real GA4 numbers read back by /api/analytics, shown in the contact section. */
export const analytics = {
  live: "GA4 live",
  active: "active now",
  events: "events · last 30 min",
  click: "click",
  clicks: "clicks",
  loading: "GA4 · reading…",
  offline: "GA4 · not connected",
};

export const lighthouse = {
  title: "Measured, not promised",
  body: "Google PageSpeed Insights audits this page once a day. Hit run to audit it again right now; the vitals on the right are yours, measured in this tab.",
  /** Shown when the live API is unavailable (no key, local dev, quota). Last local audit. */
  baseline: {
    source: "baseline · local lighthouse 13.7.0",
    date: "2026-12-02",
    mobile: { performance: 97, accessibility: 100, "best-practices": 100, seo: 100 },
    desktop: { performance: 100, accessibility: 100, "best-practices": 100, seo: 100 },
  },
};

export const pipeline = {
  title: "Watch this page ship itself",
  body: "Nothing reaches this site without passing the pipeline below. This is the latest run on main, read live from GitHub Actions: the page you're reading was shipped by one of these.",
  stages: {
    checks: "checks",
    gate: "ci-passed",
    release: "release",
    deploy: "deploy",
    live: "this page",
  },
};

export const contact = {
  meta: "IFSP graduate | 6+ years experience",
  title: "Let’s make your next page fast",
  links: [
    { label: "LinkedIn", href: "https://www.linkedin.com/in/carlos-eduardo-martins-filho-8a38b3174/" },
    { label: "GitHub", href: "https://github.com/Arduke" },
    { label: "WhatsApp", href: "https://wa.me/5513991368374" },
    { label: "Email", href: "mailto:TODO@example.com" },
  ],
};
