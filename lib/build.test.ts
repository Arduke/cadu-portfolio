import { describe, expect, it } from "vitest";
import { REPO_URL, buildInfo } from "./build";

const SHA = "2162526a9f0e4c3b8d7e6f5a4b3c2d1e0f9a8b7c";

describe("buildInfo", () => {
  it("links a release to its release notes", () => {
    expect(buildInfo("v1.2.3", SHA)).toEqual({ version: "v1.2.3", sha: "2162526", href: `${REPO_URL}/releases/tag/v1.2.3` });
  });

  it("links a PR preview to its pull request", () => {
    expect(buildInfo("pr-5", SHA).href).toBe(`${REPO_URL}/pull/5`);
  });

  it("falls back to 'dev' and the repo for a local build", () => {
    expect(buildInfo(undefined, undefined)).toEqual({ version: "dev", sha: "", href: REPO_URL });
  });

  it("links an unversioned build with a commit to that commit", () => {
    expect(buildInfo("", SHA).href).toBe(`${REPO_URL}/commit/${SHA}`);
  });
});
