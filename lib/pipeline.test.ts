import { describe, expect, it } from "vitest";
import {
  type GhJob,
  type GhRun,
  type GhTag,
  formatDuration,
  groupStatus,
  newestVersion,
  seconds,
  stepLabel,
  summarize,
  timeAgo,
  toStatus,
} from "./pipeline";

const SHA = "785e5ef2047b86f257fa54c092a60533bdcce500";

const run = (over: Partial<GhRun> = {}): GhRun => ({
  id: 47349187482,
  run_number: 12,
  run_attempt: 1,
  status: "completed",
  conclusion: "success",
  html_url: "https://github.com/Arduke/cadu-portfolio/actions/runs/47349187482",
  display_title: "feat: show the running version and commit in the footer (#5)",
  head_sha: SHA,
  run_started_at: "2026-12-04T13:59:18Z",
  created_at: "2026-12-04T13:59:18Z",
  updated_at: "2026-12-04T14:01:06Z",
  ...over,
});

const job = (name: string, over: Partial<GhJob> = {}): GhJob => ({
  name,
  status: "completed",
  conclusion: "success",
  started_at: "2026-12-04T13:59:21Z",
  completed_at: "2026-12-04T13:59:43Z",
  html_url: `https://github.com/x/${name}`,
  steps: [{ name: "Set up job", status: "completed", conclusion: "success" }],
  ...over,
});

const tags: GhTag[] = [
  { name: "v1.1.0", commit: { sha: SHA } },
  { name: "v1.0.0", commit: { sha: "500caa5" } },
  { name: "not-a-version", commit: { sha: SHA } },
];

describe("toStatus", () => {
  it.each([
    ["completed", "success", "success"],
    ["completed", "failure", "failure"],
    ["completed", "timed_out", "failure"],
    ["completed", "cancelled", "cancelled"],
    ["completed", "skipped", "skipped"],
    ["in_progress", null, "running"],
    ["queued", null, "queued"],
    ["waiting", null, "queued"],
    [undefined, null, "pending"],
  ] as const)("%s/%s → %s", (status, conclusion, expected) => {
    expect(toStatus(status, conclusion)).toBe(expected);
  });
});

describe("stepLabel", () => {
  it("drops the Run prefix and any token flag", () => {
    expect(stepLabel("Run npm run lint")).toBe("npm run lint");
    expect(stepLabel("Run vercel build --prod --token=***")).toBe("vercel build --prod");
  });
});

describe("summarize", () => {
  it("maps a finished, released run", () => {
    const names = ["lint", "typecheck", "test", "build", "audit", "ci-passed", "release", "deploy-preview", "deploy-production"];
    const s = summarize(run(), names.map((n) => job(n)), [{ number: 5, title: "feat: x", html_url: "https://github.com/pr/5" }], tags);
    expect(s.run.status).toBe("success");
    expect(s.version).toBe("v1.1.0");
    expect(s.latestVersion).toBe("v1.1.0");
    expect(s.pr?.number).toBe(5);
    expect(s.checks.map((c) => c.name)).toEqual(["lint", "typecheck", "test", "build", "audit"]);
    expect(s.deploy.name).toBe("deploy-production");
    expect([s.gate, s.release, s.deploy].every((x) => x.status === "success")).toBe(true);
  });

  it("names the running step and leaves later jobs pending", () => {
    const s = summarize(
      run({ status: "in_progress", conclusion: null, head_sha: "abc" }),
      [
        job("lint"),
        job("build", {
          status: "in_progress",
          conclusion: null,
          completed_at: null,
          steps: [
            { name: "Set up job", status: "completed", conclusion: "success" },
            { name: "Run npm run build", status: "in_progress", conclusion: null },
          ],
        }),
      ],
      [],
      tags,
    );
    expect(s.run.status).toBe("running");
    expect(s.version).toBeNull(); // no tag on this commit yet
    expect(s.latestVersion).toBe("v1.1.0");
    const build = s.checks.find((c) => c.name === "build");
    expect(build?.status).toBe("running");
    expect(build?.step).toBe("npm run build");
    expect(build?.completedAt).toBeNull();
    expect(s.checks.find((c) => c.name === "test")?.status).toBe("pending");
    expect(s.gate.status).toBe("pending");
  });

  it("points at the step that failed", () => {
    const s = summarize(
      run({ conclusion: "failure" }),
      [job("lint", { conclusion: "failure", steps: [{ name: "Run npm run lint", status: "completed", conclusion: "failure" }] })],
      [],
      [],
    );
    expect(s.run.status).toBe("failure");
    expect(s.checks[0].step).toBe("npm run lint");
  });
});

describe("groupStatus", () => {
  const of =(...xs: string[]) => xs.map((status) => ({ name: "x", status, startedAt: null, completedAt: null, url: null, step: null })) as never;
  it("fails if any check failed", () => expect(groupStatus(of("success", "failure", "running"))).toBe("failure"));
  it("runs while any check runs or waits behind a finished one", () => {
    expect(groupStatus(of("success", "running"))).toBe("running");
    expect(groupStatus(of("success", "queued"))).toBe("running");
  });
  it("queues when nothing started", () => expect(groupStatus(of("queued", "pending"))).toBe("queued"));
  it("succeeds when all succeeded", () => expect(groupStatus(of("success", "success"))).toBe("success"));
});

describe("time helpers", () => {
  it("measures durations, live while running", () => {
    expect(seconds("2026-12-04T13:59:21Z", "2026-12-04T13:59:43Z")).toBe(22);
    expect(seconds("2026-12-04T13:59:21Z", null, Date.parse("2026-12-04T14:00:21Z"))).toBe(60);
    expect(seconds(null, null)).toBeNull();
  });
  it("formats durations", () => {
    expect(formatDuration(9)).toBe("9s");
    expect(formatDuration(151)).toBe("2m 31s");
    expect(formatDuration(null)).toBe("—");
  });
  it("formats relative times", () => {
    const now = Date.parse("2026-12-04T15:00:00Z");
    expect(timeAgo("2026-12-04T14:59:40Z", now)).toBe("just now");
    expect(timeAgo("2026-12-04T14:50:00Z", now)).toBe("10 min ago");
    expect(timeAgo("2026-12-04T12:00:00Z", now)).toBe("3 h ago");
  });
  it("picks the newest semver tag", () => {
    expect(newestVersion([{ name: "v1.9.0", commit: { sha: "a" } }, { name: "v1.10.0", commit: { sha: "b" } }])).toBe("v1.10.0");
    expect(newestVersion([])).toBeNull();
  });
});
