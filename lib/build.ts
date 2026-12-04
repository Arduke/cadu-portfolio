/**
 * What is running right now. The pipeline injects these at build time
 * (.github/workflows/pipeline.yml → deploy jobs); a local build shows "dev".
 */
export const REPO = "Arduke/cadu-portfolio";
export const REPO_URL = `https://github.com/${REPO}`;

export type BuildInfo = { version: string; sha: string; href: string };

export function buildInfo(version = process.env.NEXT_PUBLIC_APP_VERSION, sha = process.env.NEXT_PUBLIC_COMMIT_SHA): BuildInfo {
  const short = sha ? sha.slice(0, 7) : "";
  const v = version || "dev";
  // A release links to its notes, a PR preview to its PR, anything else to its commit.
  const href = /^v\d+\.\d+\.\d+/.test(v)
    ? `${REPO_URL}/releases/tag/${v}`
    : /^pr-\d+$/.test(v)
      ? `${REPO_URL}/pull/${v.slice(3)}`
      : short
        ? `${REPO_URL}/commit/${sha}`
        : REPO_URL;
  return { version: v, sha: short, href };
}
