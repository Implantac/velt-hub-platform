import { beforeEach, describe, expect, it, vi } from "vitest";

type Handler = (args: {
  data: unknown;
  context: { supabase: unknown; userId: string };
}) => Promise<unknown>;

const mocks = vi.hoisted(() => ({
  events: [] as string[],
  requireWorkspaceRole: vi.fn(),
  loadContext: vi.fn(),
  runEngines: vi.fn(),
  computeScores: vi.fn(),
  aggregateSignals: vi.fn(),
  runAIInsights: vi.fn(),
}));

vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    let parse = (value: unknown) => value;
    const builder = {
      middleware: () => builder,
      inputValidator: (fn: typeof parse) => {
        parse = fn;
        return builder;
      },
      handler: (fn: Handler) => async (args: Parameters<Handler>[0]) =>
        fn({ ...args, data: parse(args.data) }),
    };
    return builder;
  },
}));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("@/lib/api/_workspace", () => ({ requireWorkspaceRole: mocks.requireWorkspaceRole }));
vi.mock("@/lib/api/_supabase", () => ({
  throwIfError: (error: { message: string } | null) => {
    if (error) throw new Error(error.message);
  },
}));
vi.mock("@/lib/brain/brain", () => ({
  loadContext: mocks.loadContext,
  runEngines: mocks.runEngines,
  computeScores: mocks.computeScores,
  aggregateSignals: mocks.aggregateSignals,
  answerQuestion: vi.fn(),
  aggregateActions: vi.fn(),
}));
vi.mock("@/lib/brain/ai-insights.server", () => ({ runAIInsights: mocks.runAIInsights }));
vi.mock("@/lib/coach/operations.server", () => ({ generateCoachBatch: vi.fn() }));

import { brainSnapshot } from "@/lib/api/brain-core.functions";

const workspaceId = "10000000-0000-4000-8000-000000000001";
const editorId = "10000000-0000-4000-8000-000000000002";
const viewerId = "10000000-0000-4000-8000-000000000003";

function supabaseFixture() {
  const tables: string[] = [];
  return {
    tables,
    from(table: string) {
      tables.push(table);
      const query: Record<string, unknown> = {};
      for (const method of ["select", "eq", "insert", "delete"]) {
        query[method] = (..._args: unknown[]) => query;
      }
      query.single = async () => ({ data: { id: "snapshot-row" }, error: null });
      query.then = (resolve: (value: unknown) => unknown, reject: (reason: unknown) => unknown) =>
        Promise.resolve({ data: null, error: null }).then(resolve, reject);
      return query;
    },
  };
}

function invoke(userId: string, supabase = supabaseFixture()) {
  return (brainSnapshot as Handler)({ data: { workspaceId }, context: { userId, supabase } });
}

beforeEach(() => {
  mocks.events.length = 0;
  mocks.requireWorkspaceRole.mockReset();
  mocks.loadContext.mockReset();
  mocks.runEngines.mockReset();
  mocks.computeScores.mockReset();
  mocks.aggregateSignals.mockReset();
  mocks.runAIInsights.mockReset();

  mocks.requireWorkspaceRole.mockImplementation(async (_supabase, _workspaceId, userId, roles) => {
    mocks.events.push("authorize");
    if (userId !== editorId || !roles.includes("editor")) throw new Error("forbidden");
  });
  mocks.loadContext.mockImplementation(async () => {
    mocks.events.push("load-context");
    return { workspaceId, userId: editorId, memory: [] };
  });
  mocks.runEngines.mockImplementation(() => {
    mocks.events.push("run-engines");
    return Object.fromEntries(
      ["user", "business", "growth", "market", "opportunity", "trust"].map((key) => [
        key,
        { facts: {} },
      ]),
    );
  });
  mocks.computeScores.mockReturnValue({
    overall: 50,
    presence: 50,
    branding: 50,
    content: 50,
    consistency: 50,
    growth: 50,
    channel_setup: 50,
  });
  mocks.aggregateSignals.mockReturnValue([]);
  mocks.runAIInsights.mockImplementation(async () => {
    mocks.events.push("ai-insights");
    return { narrative: "Insight" };
  });
});

describe("Brain snapshot AI authorization", () => {
  it("authorizes editor before loading context or generating AI insights", async () => {
    const supabase = supabaseFixture();
    await invoke(editorId, supabase);

    expect(mocks.events[0]).toBe("authorize");
    expect(mocks.events.indexOf("ai-insights")).toBeGreaterThan(mocks.events.indexOf("authorize"));
    expect(mocks.runAIInsights).toHaveBeenCalledTimes(1);
    expect(supabase.tables).toEqual(["brain_snapshots", "digital_scores", "brain_answers"]);
  });

  it("rejects a viewer before any Brain calculation, AI call, or write", async () => {
    const supabase = supabaseFixture();

    await expect(invoke(viewerId, supabase)).rejects.toThrow("forbidden");

    expect(mocks.events).toEqual(["authorize"]);
    expect(mocks.loadContext).not.toHaveBeenCalled();
    expect(mocks.runAIInsights).not.toHaveBeenCalled();
    expect(supabase.tables).toEqual([]);
  });
});
