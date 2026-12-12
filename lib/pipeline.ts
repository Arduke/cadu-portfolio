/**
 * Shared between /api/pipeline and the Pipeline section: the shape of the
 * latest run of .github/workflows/pipeline.yml on main, and the pure function
 * that boils GitHub's API responses down to it.
 */

export type Status = "pending" | "queued" | "running" | "success" | "failure" | "skipped" | "cancelled";

export type Stage = {
  name: string;
  status: Status;
  startedAt: string | null;
  completedAt: string | null;
  url: string | null;
  /** The step running now, or the step that failed. */
  step: string | null;
};

export type PipelineSnapshot = {
  ok: true;
  run: {
    number: number;
    attempt: number;
    status: Status;
    url: string;
    title: string;
    sha: string;
    startedAt: string;
    updatedAt: string;
  };
  pr: { number: number; title: string; url: string } | null;
  /** Tag created by this run (null while it runs, or when the commit isn't release-worthy). */
  version: string | null;
  /** Newest vX.Y.Z tag in the repo. */
  latestVersion: string | null;
  checks: Stage[];
  gate: Stage;
  release: Stage;
  deploy: Stage;
  fetchedAt: string;
  /** True when GitHub refused and this is the last good snapshot. */
  stale: boolean;
};

export type PipelineError = { ok: false; code: "rate-limit" | "upstream" | "empty"; error: string };
export type PipelineResponse = PipelineSnapshot | PipelineError;

/** Job names in pipeline.yml, in the order the section draws them. */
export const CHECKS = ["lint", "typecheck", "test", "build", "audit"] as const;
export const GATE = "ci-passed";
export const RELEASE = "release";
export const DEPLOY = "deploy-production";

/* ---- The slice of the GitHub REST API we read ---- */

export type GhRun = {
  id: number;
  run_number: number;
  run_attempt?: number;
  status: string;
  conclusion: string | null;
  html_url: string;
  display_title: string;
  head_sha: string;
  run_started_at?: string;
  created_at: string;
  updated_at: string;
};
export type GhStep = { name: string; status: string; conclusion: string | null };
export type GhJob = {
  name: string;
  status: string;
  conclusion: string | null;
  started_at: string | null;
  completed_at: string | null;
  html_url: string | null;
  steps?: GhStep[];
};
export type GhPull = { number: number; title: string; html_url: string };
export type GhTag = { name: string; commit: { sha: string } };

export function toStatus(status: string | undefined, conclusion: string | null | undefined): Status {
  if (!status) return "pending";
  if (status === "completed") {
    switch (conclusion) {
      case "success":
        return "success";
      case "failure":
      case "timed_out":
      case "startup_failure":
      case "action_required":
        return "failure";
      case "cancelled":
        return "cancelled";
      default:
        return "skipped"; // skipped, neutral, stale
    }
  }
  if (status === "in_progress") return "running";
  return "queued"; // queued, waiting, pending, requested
}

/** "Run npm run lint" → "npm run lint"; never leaks a masked flag. */
export function stepLabel(name: string): string {
  return name
    .replace(/^Run /, "")
    .replace(/\s--token=\S+/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 48);
}

function stage(name: string, job: GhJob | undefined): Stage {
  if (!job) return { name, status: "pending", startedAt: null, completedAt: null, url: null, step: null };
  const status = toStatus(job.status, job.conclusion);
  const steps = job.steps ?? [];
  const hit =
    status === "running"
      ? steps.find((s) => s.status === "in_progress")
      : status === "failure"
        ? steps.find((s) => s.conclusion === "failure")
        : undefined;
  return {
    name,
    status,
    startedAt: job.started_at,
    completedAt: status === "running" || status === "queued" ? null : job.completed_at,
    url: job.html_url,
    step: hit ? stepLabel(hit.name) : null,
  };
}

const SEMVER = /^v(\d+)\.(\d+)\.(\d+)$/;
const semverKey = (t: string) => {
  const m = SEMVER.exec(t);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
};

export function newestVersion(tags: GhTag[]): string | null {
  let best: { name: string; key: number[] } | null = null;
  for (const t of tags) {
    const key = semverKey(t.name);
    if (!key) continue;
    if (!best || key[0] > best.key[0] || (key[0] === best.key[0] && (key[1] > best.key[1] || (key[1] === best.key[1] && key[2] > best.key[2])))) {
      best = { name: t.name, key };
    }
  }
  return best?.name ?? null;
}

export function summarize(run: GhRun, jobs: GhJob[], pulls: GhPull[], tags: GhTag[], now = new Date()): PipelineSnapshot {
  // A re-run lists each job once per attempt; the API returns the latest attempt's jobs, but be safe.
  const byName = new Map<string, GhJob>();
  for (const j of jobs) byName.set(j.name, j);

  const pr = pulls[0];
  const own = tags.filter((t) => t.commit.sha === run.head_sha && SEMVER.test(t.name));

  return {
    ok: true,
    run: {
      number: run.run_number,
      attempt: run.run_attempt ?? 1,
      status: toStatus(run.status, run.conclusion),
      url: run.html_url,
      title: run.display_title,
      sha: run.head_sha,
      startedAt: run.run_started_at ?? run.created_at,
      updatedAt: run.updated_at,
    },
    pr: pr ? { number: pr.number, title: pr.title, url: pr.html_url } : null,
    version: newestVersion(own),
    latestVersion: newestVersion(tags),
    checks: CHECKS.map((n) => stage(n, byName.get(n))),
    gate: stage(GATE, byName.get(GATE)),
    release: stage(RELEASE, byName.get(RELEASE)),
    deploy: stage(DEPLOY, byName.get(DEPLOY)),
    fetchedAt: now.toISOString(),
    stale: false,
  };
}

export const isActive = (s: Status) => s === "running" || s === "queued" || s === "pending";

/** Combined state of the five parallel checks, for the box that holds them. */
export function groupStatus(stages: Stage[]): Status {
  const all = stages.map((s) => s.status);
  if (all.includes("failure")) return "failure";
  if (all.includes("cancelled")) return "cancelled";
  if (all.includes("running")) return "running";
  if (all.some((s) => s === "queued" || s === "pending")) return all.some((s) => s !== "pending" && s !== "queued") ? "running" : "queued";
  if (all.every((s) => s === "skipped")) return "skipped";
  return "success";
}

/** Seconds between two ISO times (or until `now` while still running). */
export function seconds(from: string | null, to: string | null, now = Date.now()): number | null {
  if (!from) return null;
  const end = to ? Date.parse(to) : now;
  return Math.max(0, Math.round((end - Date.parse(from)) / 1000));
}

export function formatDuration(s: number | null): string {
  if (s == null) return "—";
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  return `${m}m ${String(s % 60).padStart(2, "0")}s`;
}

const AGO = { now: "just now", m: "{n} min ago", h: "{n} h ago", d: "{n} d ago" };

export function timeAgo(iso: string, now = Date.now(), t = AGO): string {
  const say = (text: string, n: number) => text.replace("{n}", String(n));
  const s = Math.max(0, Math.round((now - Date.parse(iso)) / 1000));
  if (s < 45) return t.now;
  const m = Math.round(s / 60);
  if (m < 60) return say(t.m, m);
  const h = Math.round(m / 60);
  if (h < 36) return say(t.h, h);
  return say(t.d, Math.round(h / 24));
}
