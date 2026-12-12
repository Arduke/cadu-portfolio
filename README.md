# Carlos Eduardo (Cadu) — Portfolio

A single-page portfolio built around one idea: **The Performance Thread**, a single SVG path that never disappears. It pulses in the hero, stretches into a divider, bends into a vertical timeline, splits into parallel requests, becomes a frame-time graph, frames each case study, and finally condenses into a point that blooms into the rings around the contact buttons.

Stack: Next.js (App Router), Tailwind CSS v4, GSAP + ScrollTrigger + MorphSVG, Lenis.

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
npm run build && npm start
```

MorphSVG ships in the public `gsap` npm package (all GSAP plugins have been free since 3.13), so no private registry or token is needed.

## CI/CD

Every PR and every push to `main` runs [`pipeline.yml`](.github/workflows/pipeline.yml):

| Stage | What blocks the pipeline |
|---|---|
| `npm ci` | `package-lock.json` out of sync, or install fails |
| `lint` | any ESLint error **or warning** (`--max-warnings=0`) |
| `typecheck` | any TypeScript error |
| `test` | any failing Vitest test |
| `build` | `next build` fails |
| `audit` | a high/critical vulnerability in production deps; on PRs, a newly added vulnerable dependency |
| `ci-passed` | the gate: green only if all of the above are green. Deploys `need` it. |
| `release` | on `main` only: [semantic-release](https://semantic-release.gitbook.io) reads the commits since the last tag and creates tag `vX.Y.Z` + a GitHub Release |
| `deploy-*` | Vercel, preview per PR and production on `main`, built with `NEXT_PUBLIC_APP_VERSION` |

Also: CodeQL security scanning ([`codeql.yml`](.github/workflows/codeql.yml)), a Conventional Commits check on PR titles ([`pr-title.yml`](.github/workflows/pr-title.yml)) and Dependabot.

**Versioning.** PRs are squash-merged, so the PR title is the commit that decides the version: `fix: …` → patch, `feat: …` → minor, `feat!: …` (or `BREAKING CHANGE:` in the body) → major. `chore:`, `docs:`, `ci:` and the like ship without a new version.

**Run the same checks locally:** `npm run verify`.

**Turning on deploys.** Vercel's own Git deploys are off (`vercel.json`), so nothing reaches production without passing the pipeline. In the GitHub repo add secrets `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID` and the variable `VERCEL_ENABLED=true`.

## Before publishing

- All copy lives in `lib/content/en.ts` and `lib/content/pt.ts`.
- Copy `.env.example` to `.env.local` (or set them on the host):
  - `NEXT_PUBLIC_SITE_URL`: the public origin. Used for canonical, Open Graph, `robots.txt`, `sitemap.xml`, and as the page PageSpeed Insights audits. If unset, a production build uses the address in `lib/site.ts`.
  - `PSI_API_KEY`: server-only PageSpeed Insights API key for `/api/lighthouse`. Without it (or on localhost) the Lighthouse section shows the baseline from `lib/content/index.ts`.

## Extras

| Feature | Where | Notes |
| --- | --- | --- |
| Fake GA4/GTM tracking | `components/tracking/*`, `lib/tracking.ts` | Starts when the "Data & analytics" card is visible. Clicks and focus get an outline + tooltip and a real `window.dataLayer.push`; also `section_view` (with `engagement_time_msec`) and `scroll_depth`. `[ disable ]` is stored in `localStorage` (`cadu:tracking`). Loaded as its own chunk only when triggered. |
| Real GA4 + live counts | `components/Analytics.tsx`, `lib/analytics.ts`, `app/api/analytics/route.ts`, `lib/ga4.ts`, `lib/ga-live.ts`, `components/LiveAnalytics.tsx` | gtag.js (`G-2CNN4LR86X`) loads on the first interaction or ~4 s after idle. `data-track="<id>"` sends `cta_click { cta_id, section }`; each `[data-section]` / `[data-track-view]` sends `component_view { component }` once per page. `/api/analytics` reads the property back with a service account (`GA_SERVICE_ACCOUNT_KEY`, `GA_PROPERTY_ID`): realtime users/events + 28-day clicks per `cta_id`. The contact section shows them, polled every 30 s while on screen; this tab's own clicks count at once. `cta_id` and `component` must be registered as event-scoped custom dimensions. `[ disable ]` also turns GA4 off. |
| Live Lighthouse | `app/api/lighthouse/route.ts`, `components/sections/Lighthouse.tsx` | PSI API with a field mask, cached 24 h (`next.revalidate`). `?fresh=1` skips the cache, throttled to one run per 5 min per strategy per server instance. Web Vitals of the visit via `web-vitals`, loaded at idle. The thread draws a ring around each gauge. |
| Live pipeline ("ship log") | `app/api/pipeline/route.ts`, `lib/pipeline.ts`, `components/sections/Pipeline.tsx` | The latest `pipeline.yml` run on `main`, read from the GitHub REST API (run, jobs, PR, tags). The CDN caches it 4 s while a run is moving and 30 s once it's done; the section polls every 5 s / 60 s, only while on screen and the tab is visible. "This page" compares the commit this build was made from (`NEXT_PUBLIC_COMMIT_SHA`) with the run's. The thread draws the four edges between the five stage boxes. Set `GH_PIPELINE_TOKEN` on the host (see `.env.example`); without it GitHub allows 60 requests/hour. |
| Hidden terminal | `components/terminal/*` | `~` or `` ` `` (also the ABNT2 dead key), or tap the `// CADU_` logo. `help`, `whoami`, `ls cases`, `cat case_01`, `lighthouse`, `tracking on/off`, `contact`, `clear`, `exit`. |
| Ad lab | `components/adlab/*`, `lib/ad-lab.ts`, `public/ad-lab.html` | Opens from the first screen and from the "vacant ad slot" beside case 01 (`Teaser.tsx`), which asks visitors what their attention is worth. Loads Google's public sample ad through GPT in limited-ads mode (no ad cookies, no account) and times it with Resource Timing and GPT events: steps, time on screen, viewability, weight, longest freeze. The auction next to it is simulated and labelled so. Each run gets its own same-origin frame, so Google's scripts never touch the page, and nothing loads before the click. |
| Hands-free tour | `components/tour/*`, `lib/tour.ts` | If nobody touches the page for longer than a section takes to read (14 to 45 s, from its word count), a 6 s countdown appears and the page glides to the next stop. Any scroll, click, key or mouse move starts the wait over; "stay here", Tab, the header's pause button and reduced motion turn it off. |
| Crosshair cursor | `components/Crosshair.tsx` | Mouse only, off with reduced motion. |
| Languages | `lib/content/{en,pt}.ts`, `components/Content.tsx`, `app/(en)`, `app/(pt)` | `/` is English, `/pt` Portuguese, linked with hreflang. Each page ships only its own copy. A test checks that both files have the same keys and placeholders. |
| Menu | `components/Header.tsx`, `lib/nav.ts`, `lib/motion.ts` | Jumps to a section's resting point, marks the current one, and can pause every looping animation. `/#cases` links work too. |
| Plain-language hints | `components/Hint.tsx` | The "?" next to a number explains what it means. |
| Email button | `components/contact/EmailNotice.tsx`, `lib/contact.ts` | Copies the address and offers Gmail or the email app. The address is put together on click, so it is not in the HTML. |
| SEO | `app/robots.ts`, `app/sitemap.ts`, `components/SocialCard.tsx`, `components/RootShell.tsx` | |

## How the motion works

| File | Role |
| --- | --- |
| `lib/geometry.ts` | Builds every keyframe of the thread. Each shape is exactly 4 open subpaths × 96 points, so MorphSVG always morphs vertex-to-vertex and the line never jumps or re-orders. |
| `components/Thread.tsx` | The fixed, viewport-sized SVG. One `<path>` in `<defs>`, drawn three times with `<use>` (halo, glow, core) for a neon look without a blur filter. |
| `components/Experience.tsx` | The section pins, the **master timeline**, and its scrub + snap. |
| `components/SmoothScroll.tsx` | Lenis, mounted in `components/RootShell.tsx` and driven by GSAP's ticker. |
| `components/sections/*` | Section markup. Each has invisible `data-anchor` elements that tell the thread where to go. |

**Pins.** Every section is pinned for a set number of viewport heights (`PINS` in `Experience.tsx`). While pinned, the section is frozen in the viewport, so a shape built from its anchors lines up exactly with the content. Between pins, the thread morphs while the next section scrolls in.

**One timeline, measured in scroll pixels.** Rather than many competing ScrollTriggers, there is one paused GSAP timeline whose time unit is scroll pixels. Each morph and content change is placed at the scroll offset where it should happen, and a single ScrollTrigger moves the timeline's playhead with `scrub: 1`, snapping between the resting states of the five sections. Fast scrubbing in either direction can't render out of order. The timeline is rebuilt on every ScrollTrigger refresh (resize, font load), from fresh anchor measurements.

**Anchors are never animated.** Content that moves (cards sliding, buttons scaling) is a sibling of its anchor, so transforms never distort the measured geometry.

**Performance notes**
- No SVG filters; glow is layered strokes.
- The hero oscillation is one `transform` attribute on a `<g>`, switched off as soon as the pulse flattens.
- The FPS meter in the Core section is real (`requestAnimationFrame`) and only runs while that section is on screen.
- The hero shows this visit's real Largest Contentful Paint via `PerformanceObserver`.
- `prefers-reduced-motion`: Lenis, snap, scrub smoothing and the oscillation are disabled and the intro is skipped; the thread still follows the scrollbar, since the user drives it directly.

## Tuning

- Smoothing and snap: `SCRUB`, `RESTS` and `SNAP_COMMIT` in `components/Experience.tsx`.
- Pin lengths: `PINS` in `components/Experience.tsx`.
- Where a card sits (and so where its frame is drawn): `BOX` in `components/sections/Cases.tsx`.
- Colours and type: the `@theme` block in `app/globals.css`.
