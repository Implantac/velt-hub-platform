import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import pt from "@/lib/i18n/locales/pt-BR.json";
import en from "@/lib/i18n/locales/en-US.json";
const source = (path: string) => readFileSync(join(process.cwd(), "src", path), "utf8");
function productionClients(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    if (entry.name === "__tests__") return [];
    const path = join(directory, entry.name);
    return entry.isDirectory() ? productionClients(path) : /\.tsx?$/.test(path) ? [path] : [];
  });
}
const leaves = (value: unknown, prefix = ""): string[] =>
  typeof value === "string"
    ? [prefix]
    : Object.entries(value as Record<string, unknown>).flatMap(([key, child]) =>
        leaves(child, prefix ? `${prefix}.${key}` : key),
      );
describe("Digital Twin consumer boundary and complete localized copy", () => {
  it("keeps TwinPanel a thin composition shell, no render-time prefill or legacy writer", () => {
    const text = source("features/brain-lab/panels/TwinPanel.tsx");
    expect(text).toContain("DigitalTwinSurface");
    expect(text).not.toMatch(
      /useState|useServerFn|useWorkspaceQuery|useWorkspaceMutation|setForm|upsertDigitalTwin|getDigitalTwin/,
    );
  });
  it("no known production UI calls the two old Twin endpoints; server exports remain explicit", () => {
    for (const directory of ["features", "components", "routes"]) {
      const matches = productionClients(join(process.cwd(), "src", directory)).filter((path) =>
        /\b(?:getDigitalTwin|upsertDigitalTwin)\b/.test(readFileSync(path, "utf8")),
      );
      expect(matches).toEqual([]);
    }
    expect(source("lib/api/brain-evolution.functions.ts")).toContain(
      "export const getDigitalTwin =",
    );
    expect(source("lib/api/brain-evolution.functions.ts")).toContain(
      "export const upsertDigitalTwin =",
    );
  });
  it("keys the private inner surface by both account and workspace, with recognized personal membership", () => {
    const text = source("features/digital-twin/DigitalTwinSurface.tsx");
    expect(text).toContain("useWorkspaceAccess()");
    expect(text).toContain("canReadTwin(access.role)");
    expect(text).toContain("key={`${access.userId}:${workspaceId}`}");
    expect(text).not.toMatch(/\.from\(|useServerFn|brain-evolution\.functions/);
  });
  it("stacks the header/action on small screens instead of squeezing the title into a narrow flex column", () => {
    const text = source("features/digital-twin/DigitalTwinSurface.tsx");
    expect(text).toContain(
      'className="flex flex-col items-start gap-4 sm:flex-row sm:justify-between"',
    );
    expect(text).toContain('className="w-full min-w-0 space-y-2 sm:flex-1"');
  });
  it("uses only the dedicated confirmed account API and no persistent draft/retry mutation writer", () => {
    const text = source("features/digital-twin/hooks/use-digital-twin.ts");
    expect(text).toContain('from "@/lib/api/digital-twin.functions"');
    expect(text).toMatch(/twinAccountRequest\(\s*userId,/);
    expect(text).toMatch(/confirmTwinReceipt\(\s*await forAccount\(/);
    expect(text).toContain('refetchType: "none"');
    expect(text).toContain("mounted.current ? await read(receipt) : false");
    expect(text).not.toMatch(
      /localStorage|sessionStorage|useWorkspaceMutation|brain-evolution\.functions|emitMemoryEvent|upsertDigitalTwin/,
    );
  });
  it("does not change shared Skills composition or URL navigation for inactive panels", () => {
    expect(source("features/brain-lab/panels/SkillsPanel.tsx")).toContain('placement="panel"');
    const text = source("routes/_authenticated/app.brain-lab.tsx");
    expect(text).toContain('tab === "twin" && <TwinPanel />');
    expect(text).toContain("validateSearch: brainLabSearch");
    expect(text).toContain('modulePageHead("brain_lab")');
  });
  it("new metadata cannot be patched and the DB trigger remains the authority for updated_at", () => {
    const text = source("lib/digital-twin/operations.server.ts");
    expect(text).not.toMatch(/\.upsert\(|\.delete\(|emitMemoryEvent|invalidateBrainCache|fetch\(/);
    expect(text).toMatch(/\.eq\("version", current.version\)/);
    expect(text).toMatch(/\.eq\("updated_at", current.updated_at\)/);
  });
  it("PT/EN have identical nonempty new leaves and matching interpolation variables", () => {
    expect(leaves(pt.digitalTwinNative).sort()).toEqual(leaves(en.digitalTwinNative).sort());
    const valueAt = (root: unknown, key: string) =>
      key
        .split(".")
        .reduce((node, part) => (node as Record<string, unknown>)[part], root) as string;
    for (const key of leaves(pt.digitalTwinNative)) {
      const a = valueAt(pt.digitalTwinNative, key),
        b = valueAt(en.digitalTwinNative, key);
      expect(a.trim()).not.toBe("");
      expect(b.trim()).not.toBe("");
      const vars = (value: string) =>
        [...value.matchAll(/\{\{([^}]+)\}\}/g)].map((match) => match[1]).sort();
      expect(vars(a)).toEqual(vars(b));
    }
  });
});
