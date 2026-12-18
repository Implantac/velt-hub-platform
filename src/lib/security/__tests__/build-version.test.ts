import { describe, expect, it, vi } from "vitest";
import { buildVersionPlugin, resolveBuildCommitSha } from "../../../../vite/build-version";

const SHA = "27f68f8f4445e7a76debf957d807b81432e1369b";

describe("public build version manifest", () => {
  it("prefers a validated full Git commit SHA from the build platform", () => {
    const readGit = vi.fn(() => "f".repeat(40));
    expect(resolveBuildCommitSha({ VERCEL_GIT_COMMIT_SHA: SHA.toUpperCase() }, readGit)).toBe(SHA);
    expect(readGit).not.toHaveBeenCalled();
  });

  it("falls back to the checked-out Git commit and never publishes an abbreviated ref", () => {
    expect(resolveBuildCommitSha({}, () => `${SHA}\n`)).toBe(SHA);
    expect(resolveBuildCommitSha({ GITHUB_SHA: "27f68f8" }, () => SHA)).toBe(SHA);
    expect(resolveBuildCommitSha({}, () => "unavailable")).toBe("unknown");
  });

  it("emits only the full SHA at a stable public path", () => {
    const emitFile = vi.fn();
    const plugin = buildVersionPlugin(SHA);
    if (typeof plugin.generateBundle !== "function") throw new Error("Expected build hook");
    plugin.generateBundle.call({ emitFile } as never, {} as never, {} as never, false);
    expect(emitFile).toHaveBeenCalledWith({
      type: "asset",
      fileName: "version.json",
      source: `{"gitSha":"${SHA}"}\n`,
    });
  });
});
