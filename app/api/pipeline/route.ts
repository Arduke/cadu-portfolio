import { NextResponse } from "next/server";
import { REPO } from "@/lib/build";
import {
  type GhJob,
  type GhPull,
  type GhRun,
  type GhTag,
  type PipelineError,
  type PipelineSnapshot,
  isActive,
  summarize,
} from "@/lib/pipeline";

/**
 * GET /api/pipeline
 *
 * The latest run of pipeline.yml on main, read from the GitHub REST API: four
 * small requests (run, its jobs, its PR, the tags). The token (env
 * GH_PIPELINE_TOKEN, a fine-grained token with read-only access to public
 * repositories) stays on the server; without it GitHub allows 60 requests an
 * hour, which is enough for local dev only.
 *
 * The CDN caches the answer: a few seconds while the run is moving, longer
 * once it's done, so any number of visitors costs at most ~4 GitHub calls
 * every few seconds.
 */

const API = "https://api.github.com";
const TIMEOUT_MS = 8000;

let lastGood: PipelineSnapshot | null = null;

class GitHubError extends Error {
  constructor(
    readonly status: number,
    readonly rateLimited: boolean,
  ) {
    super(`GitHub answered ${status}`);
  }
}

async function gh<T>(path: string): Promise<T> {
  const token = process.env.GH_PIPELINE_TOKEN;
  const res = await fetch(`${API}/repos/${REPO}${path}`, {
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: {
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "cadu-portfolio-pipeline-view",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
  if (!res.ok) {
    const limited = res.status === 429 || (res.status === 403 && res.headers.get("x-ratelimit-remaining") === "0");
    throw new GitHubError(res.status, limited);
  }
  return (await res.json()) as T;
}

function fail(code: PipelineError["code"], error: string, status: number) {
  // Better a slightly old pipeline than none: serve the last good snapshot if there is one.
  if (lastGood) {
    return NextResponse.json<PipelineSnapshot>(
      { ...lastGood, stale: true },
      { headers: { "Cache-Control": "public, s-maxage=15, stale-while-revalidate=60" } },
    );
  }
  return NextResponse.json<PipelineError>({ ok: false, code, error }, { status, headers: { "Cache-Control": "public, s-maxage=15" } });
}

export async function GET() {
  try {
    const runs = await gh<{ workflow_runs: GhRun[] }>("/actions/workflows/pipeline.yml/runs?branch=main&event=push&per_page=1");
    const run = runs.workflow_runs[0];
    if (!run) return fail("empty", "no pipeline run on main yet", 404);

    const [jobs, pulls, tags] = await Promise.all([
      gh<{ jobs: GhJob[] }>(`/actions/runs/${run.id}/jobs?per_page=50`),
      gh<GhPull[]>(`/commits/${run.head_sha}/pulls`).catch(() => [] as GhPull[]),
      gh<GhTag[]>("/tags?per_page=30").catch(() => [] as GhTag[]),
    ]);

    const snap = summarize(run, jobs.jobs, pulls, tags);
    lastGood = snap;
    const moving = isActive(snap.run.status);
    return NextResponse.json(snap, {
      headers: {
        "Cache-Control": moving ? "public, s-maxage=4, stale-while-revalidate=8" : "public, s-maxage=30, stale-while-revalidate=300",
      },
    });
  } catch (e) {
    if (e instanceof GitHubError && e.rateLimited) return fail("rate-limit", "GitHub API rate limit reached", 429);
    return fail("upstream", e instanceof Error ? e.message : "GitHub did not answer", 502);
  }
}
