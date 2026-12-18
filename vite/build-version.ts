import { execFileSync } from "node:child_process";
import type { Plugin } from "vite";

const FULL_SHA = /^[0-9a-f]{40}$/i;

function normalizedSha(value: string | undefined): string | null {
  const candidate = value?.trim();
  return candidate && FULL_SHA.test(candidate) ? candidate.toLowerCase() : null;
}

export function resolveBuildCommitSha(
  env: NodeJS.ProcessEnv = process.env,
  readGitHead: () => string = () =>
    execFileSync("git", ["rev-parse", "HEAD"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }),
): string {
  for (const value of [
    env.VERCEL_GIT_COMMIT_SHA,
    env.GITHUB_SHA,
    env.CI_COMMIT_SHA,
    env.COMMIT_REF,
    env.SOURCE_VERSION,
  ]) {
    const sha = normalizedSha(value);
    if (sha) return sha;
  }
  try {
    return normalizedSha(readGitHead()) ?? "unknown";
  } catch {
    return "unknown";
  }
}

/** Emits a harmless public manifest so Vercel/Lovable can be compared by SHA. */
export function buildVersionPlugin(sha = resolveBuildCommitSha()): Plugin {
  return {
    name: "velt-build-version",
    apply: "build",
    generateBundle() {
      this.emitFile({
        type: "asset",
        fileName: "version.json",
        source: `${JSON.stringify({ gitSha: normalizedSha(sha) ?? "unknown" })}\n`,
      });
    },
  };
}
