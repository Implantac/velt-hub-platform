import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TWIN_MEMBER_ROLES, twinSameInstant, type TwinRecord } from "@/lib/digital-twin/contracts";
import {
  twin,
  input,
  scope,
  uid,
  otherUser,
  workspaceId,
  otherWorkspace,
  operationId,
  earlier,
  at,
} from "@/lib/digital-twin/__tests__/fixtures";

type Query = { table: string; actions: { name: string; args: unknown[] }[] };
type Result = { data: unknown; error: { message: string; code?: string } | null };
type Handler = ((args: { data?: unknown; context: unknown }) => Promise<unknown>) & {
  method: string;
  middlewareCount: number;
};
vi.mock("@tanstack/react-start", () => ({
  createServerFn: ({ method }: { method: string }) => {
    let parse = (value: unknown) => value,
      middlewareCount = 0;
    const builder = {
      middleware: (items: unknown[]) => {
        middlewareCount = items.length;
        return builder;
      },
      validator: (fn: typeof parse) => {
        parse = fn;
        return builder;
      },
      handler: (fn: Handler) =>
        Object.assign(
          async (args: Parameters<Handler>[0]) => fn({ ...args, data: parse(args.data) }),
          { method, middlewareCount },
        ),
    };
    return builder;
  },
}));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
import { getPersonalDigitalTwin, savePersonalDigitalTwin } from "../digital-twin.functions";
const action = (query: Query, name: string, col?: string) =>
  query.actions.find((a) => a.name === name && (col === undefined || a.args[0] === col));
const writing = (query: Query) =>
  ["insert", "update", "upsert", "delete"].some((name) => action(query, name));
function fixture(
  options: {
    rows?: TwinRecord[];
    role?: unknown;
    secondRole?: unknown;
    memberError?: boolean;
    beforeWrite?: (rows: TwinRecord[]) => void;
    override?: (query: Query, result: Result) => Result;
  } = {},
) {
  const rows = structuredClone(options.rows ?? [twin()]),
    queries: Query[] = [];
  let members = 0;
  const context = {
    userId: uid,
    supabase: {
      from: (table: string) => {
        if (!["workspace_members", "digital_twins"].includes(table))
          throw new Error("Unexpected side effect: " + table);
        const query: Query = { table, actions: [] };
        queries.push(query);
        const builder: Record<string, unknown> = {};
        for (const name of ["select", "eq", "insert", "update", "upsert", "delete"])
          builder[name] = (...args: unknown[]) => {
            query.actions.push({ name, args });
            return builder;
          };
        const result = (): Result => {
          let out: Result;
          if (table === "workspace_members") {
            const first = Object.hasOwn(options, "role") ? options.role : "owner",
              role =
                members++ === 0 || !Object.hasOwn(options, "secondRole")
                  ? first
                  : options.secondRole;
            out = {
              data: role === null ? null : { role },
              error: options.memberError ? { message: "synthetic member failure" } : null,
            };
          } else {
            if (writing(query)) options.beforeWrite?.(rows);
            const eq = (col: string) => action(query, "eq", col)?.args[1],
              selected = rows.filter(
                (row) => row.user_id === eq("user_id") && row.workspace_id === eq("workspace_id"),
              );
            let data: unknown = selected.length === 1 ? structuredClone(selected[0]) : null,
              error: Result["error"] =
                selected.length > 1 ? { message: "synthetic multiple singleton rows" } : null;
            if (action(query, "insert")) {
              const payload = structuredClone(action(query, "insert")!.args[0]) as TwinRecord;
              if (
                rows.some(
                  (row) =>
                    (row.user_id === payload.user_id &&
                      row.workspace_id === payload.workspace_id) ||
                    row.id === payload.id,
                )
              ) {
                data = null;
                error = { code: "23505", message: "synthetic unique collision" };
              } else {
                rows.push(payload);
                data = structuredClone(payload);
              }
            } else if (action(query, "update")) {
              const current = selected.find(
                (row) =>
                  row.id === eq("id") &&
                  row.version === eq("version") &&
                  twinSameInstant(row.updated_at, eq("updated_at") as string),
              );
              if (current) {
                Object.assign(current, action(query, "update")!.args[0], { updated_at: at });
                data = structuredClone(current);
              } else data = null;
            }
            out = { data, error };
          }
          return options.override?.(query, out) ?? out;
        };
        for (const terminal of ["single", "maybeSingle"])
          builder[terminal] = async () => {
            query.actions.push({ name: terminal, args: [] });
            return result();
          };
        builder.then = (
          resolve: (value: Result) => unknown,
          reject: (reason: unknown) => unknown,
        ) => Promise.resolve(result()).then(resolve, reject);
        return builder;
      },
    },
  };
  return { rows, queries, context };
}
const run = (fn: unknown, f: ReturnType<typeof fixture>, ...data: unknown[]) =>
  (fn as Handler)({ data: data.length ? data[0] : scope(), context: f.context });
const writes = (f: ReturnType<typeof fixture>) => f.queries.filter(writing);
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(at));
});
afterEach(() => vi.useRealTimers());

describe("Native Digital Twin read boundary", () => {
  it("GET is authenticated, confirms recognized membership and selects one complete personal row, never writes", async () => {
    const f = fixture(),
      result = await run(getPersonalDigitalTwin, f);
    expect((getPersonalDigitalTwin as unknown as Handler).method).toBe("GET");
    expect((getPersonalDigitalTwin as unknown as Handler).middlewareCount).toBe(1);
    expect(result).toMatchObject({
      ...scope(),
      twin: twin(),
      checkedAt: new Date(at).toISOString(),
    });
    expect(f.queries.map((q) => q.table)).toEqual(["workspace_members", "digital_twins"]);
    expect(f.queries[0].actions).toEqual([
      { name: "select", args: ["role"] },
      { name: "eq", args: ["workspace_id", workspaceId] },
      { name: "eq", args: ["user_id", uid] },
      { name: "maybeSingle", args: [] },
    ]);
    expect(f.queries[1].actions).toEqual([
      { name: "select", args: ["*"] },
      { name: "eq", args: ["workspace_id", workspaceId] },
      { name: "eq", args: ["user_id", uid] },
      { name: "maybeSingle", args: [] },
    ]);
    expect(writes(f)).toHaveLength(0);
  });
  it.for(TWIN_MEMBER_ROLES)("member %s reads only their own record", async (role) => {
    const f = fixture({
      role,
      rows: [twin(), twin({ user_id: otherUser }), twin({ workspace_id: otherWorkspace })],
    });
    await expect(run(getPersonalDigitalTwin, f)).resolves.toMatchObject({ twin: twin() });
    expect(writes(f)).toHaveLength(0);
  });
  it("confirms absence only from a valid empty singleton read, with no defaults or write", async () => {
    const f = fixture({ rows: [] });
    await expect(run(getPersonalDigitalTwin, f)).resolves.toMatchObject({ twin: null });
    expect(writes(f)).toHaveLength(0);
  });
  it.for([
    null,
    undefined,
    {},
    { workspaceId },
    { ...scope(), accountId: "bad" },
    { ...scope(), extra: true },
  ])("rejects ambiguous scope before queries", async (data) => {
    const f = fixture();
    await expect(run(getPersonalDigitalTwin, f, data)).rejects.toThrow();
    expect(f.queries).toHaveLength(0);
  });
  it.each([getPersonalDigitalTwin, savePersonalDigitalTwin])(
    "rejects an expected account different from Auth before even membership",
    async (fn) => {
      const f = fixture();
      await expect(
        run(
          fn,
          f,
          fn === getPersonalDigitalTwin
            ? { ...scope(), accountId: otherUser }
            : input({ accountId: otherUser }),
        ),
      ).rejects.toThrow();
      expect(f.queries).toHaveLength(0);
    },
  );
  it.for([null, undefined, "", "OWNER", "administrator", 0, {}, ["viewer"]])(
    "fails closed on unknown/absent membership",
    async (role) => {
      const f = fixture({ role });
      await expect(run(getPersonalDigitalTwin, f)).rejects.toThrow();
      expect(f.queries).toHaveLength(1);
      expect(writes(f)).toHaveLength(0);
    },
  );
  it("propagates membership read failure without reading private fields", async () => {
    const f = fixture({ memberError: true });
    await expect(run(getPersonalDigitalTwin, f)).rejects.toThrow("synthetic member failure");
    expect(f.queries).toHaveLength(1);
  });
  it.for([
    undefined,
    {},
    [],
    twin({ user_id: otherUser }),
    twin({ workspace_id: otherWorkspace }),
    { ...twin(), inferred: undefined },
    { ...twin(), daily_hours: "0" },
  ])("rejects malformed or foreign singleton transport instead of absence", async (data) => {
    const f = fixture({
      override: (q, result) => (q.table === "digital_twins" ? { ...result, data } : result),
    });
    await expect(run(getPersonalDigitalTwin, f)).rejects.toThrow();
    expect(writes(f)).toHaveLength(0);
  });
  it("a failed read with null data is not a confirmed missing profile", async () => {
    const f = fixture({
      override: (q, result) =>
        q.table === "digital_twins"
          ? { data: null, error: { message: "synthetic read failure" } }
          : result,
    });
    await expect(run(getPersonalDigitalTwin, f)).rejects.toThrow("synthetic read failure");
  });
  it("does not hide a singleton uniqueness failure", async () => {
    const f = fixture({ rows: [twin(), twin({ id: operationId })] });
    await expect(run(getPersonalDigitalTwin, f)).rejects.toThrow(
      "synthetic multiple singleton rows",
    );
  });
});
describe("Native Digital Twin explicit create/update/no-op", () => {
  it("POST updates only explicit changed fields plus version, with exact ID/account/workspace/version/DB-timestamp CAS", async () => {
    const f = fixture(),
      result = await run(savePersonalDigitalTwin, f, input());
    expect((savePersonalDigitalTwin as unknown as Handler).method).toBe("POST");
    expect((savePersonalDigitalTwin as unknown as Handler).middlewareCount).toBe(1);
    expect(result).toMatchObject({
      operationId,
      mode: "updated",
      changedFields: ["daily_hours", "audience_type"],
      recordedAt: at,
      twin: {
        ...twin(),
        daily_hours: 0,
        audience_type: " Público novo ",
        version: 4,
        updated_at: at,
      },
    });
    expect(f.queries.map((q) => q.table)).toEqual([
      "workspace_members",
      "digital_twins",
      "workspace_members",
      "digital_twins",
    ]);
    expect(writes(f)).toHaveLength(1);
    expect(writes(f)[0].actions).toEqual([
      { name: "update", args: [{ daily_hours: 0, audience_type: " Público novo ", version: 4 }] },
      { name: "eq", args: ["id", twin().id] },
      { name: "eq", args: ["user_id", uid] },
      { name: "eq", args: ["workspace_id", workspaceId] },
      { name: "eq", args: ["version", 3] },
      { name: "eq", args: ["updated_at", earlier] },
      { name: "select", args: [] },
      { name: "single", args: [] },
    ]);
    expect(action(writes(f)[0], "update")?.args[0]).not.toHaveProperty("updated_at");
  });
  it.for(TWIN_MEMBER_ROLES)(
    "member %s may update their own personal profile, including viewer",
    async (role) => {
      const f = fixture({ role });
      await expect(run(savePersonalDigitalTwin, f, input())).resolves.toMatchObject({
        mode: "updated",
      });
      expect(writes(f)).toHaveLength(1);
    },
  );
  it("creates only after absence with explicit actor/ID/default nulls/metadata/version/creation time", async () => {
    const f = fixture({ rows: [] });
    await expect(
      run(savePersonalDigitalTwin, f, input({ expected: null, changes: { daily_hours: 0 } })),
    ).resolves.toMatchObject({
      mode: "created",
      twin: {
        id: operationId,
        user_id: uid,
        workspace_id: workspaceId,
        daily_hours: 0,
        work_style: null,
        preferred_formats: null,
        inferred: {},
        observations: [],
        version: 1,
        created_at: new Date(at).toISOString(),
        updated_at: new Date(at).toISOString(),
      },
    });
    expect(writes(f)).toHaveLength(1);
    expect(action(writes(f)[0], "insert")).toBeDefined();
  });
  it("a second edit updates the unique current row, does not append a profile history", async () => {
    const f = fixture({ rows: [] });
    const first = (await run(savePersonalDigitalTwin, f, input({ expected: null }))) as {
      twin: TwinRecord;
    };
    const second = (await run(
      savePersonalDigitalTwin,
      f,
      input({ expected: first.twin, changes: { daily_hours: 24 } }),
    )) as { twin: TwinRecord };
    expect(second.twin.id).toBe(operationId);
    expect(second.twin.version).toBe(2);
    expect(second.twin.daily_hours).toBe(24);
    expect(f.rows).toHaveLength(1);
    expect(writes(f).map((q) => q.actions[0].name)).toEqual(["insert", "update"]);
  });
  it("an exact no-op preserves even oversized/empty/technical legacy data and dates without a write", async () => {
    const original = twin({
        work_style: "x".repeat(700),
        strengths: ["", " \n "],
        daily_hours: -0.25,
        inferred: false,
        version: 2_147_483_647,
      }),
      f = fixture({ rows: [original] });
    await expect(
      run(savePersonalDigitalTwin, f, input({ expected: original, changes: {} })),
    ).resolves.toMatchObject({ mode: "unchanged", recordedAt: null, twin: original });
    expect(writes(f)).toHaveLength(0);
    expect(f.queries).toHaveLength(2);
  });
  it("only a changed field is bounded: unrelated oversized old text/list/hours and technical metadata stay byte-identical", async () => {
    const original = twin({
        work_style: "x".repeat(700),
        strengths: ["", " \n "],
        daily_hours: 25,
        inferred: ["legacy", false],
      }),
      f = fixture({ rows: [original] });
    const result = (await run(
      savePersonalDigitalTwin,
      f,
      input({ expected: original, changes: { best_channel: "email" } }),
    )) as { twin: TwinRecord };
    expect(result.twin).toEqual({
      ...original,
      best_channel: "email",
      version: original.version + 1,
      updated_at: at,
    });
    expect(action(writes(f)[0], "update")!.args[0]).toEqual({ best_channel: "email", version: 4 });
  });
  it("null, empty list, duplicate entries and commas are intentional states, never split/deduplicated", async () => {
    const f = fixture();
    const changes = {
      preferred_formats: ["texto, inteiro", "linha\nquebrada", "igual", "igual"],
      avoided_formats: [],
      pain_points: null,
    };
    await expect(run(savePersonalDigitalTwin, f, input({ changes }))).resolves.toMatchObject({
      twin: changes,
    });
  });
  it.for([{}, { daily_hours: null }, { strengths: null }])(
    "does not create a default empty profile",
    async (changes) => {
      const f = fixture({ rows: [] });
      await expect(
        run(savePersonalDigitalTwin, f, input({ expected: null, changes })),
      ).rejects.toThrow();
      expect(f.queries).toHaveLength(0);
    },
  );
  it.for([
    null,
    undefined,
    {},
    { ...input(), expected: undefined },
    { ...input(), changes: { inferred: {} } },
    { ...input(), changes: { version: 99 } },
    { ...input(), changes: { daily_hours: "0" } },
    { ...input(), changes: { daily_hours: 25 } },
    { ...input(), changes: { strengths: [""] } },
  ])("rejects unscoped/blind/uncontrolled input before any query", async (value) => {
    const f = fixture();
    await expect(run(savePersonalDigitalTwin, f, value)).rejects.toThrow();
    expect(f.queries).toHaveLength(0);
  });
  it.for([
    input({ expected: twin({ user_id: otherUser }) }),
    input({ expected: twin({ workspace_id: otherWorkspace }) }),
  ])("rejects a foreign base before querying anything", async (value) => {
    const f = fixture();
    await expect(run(savePersonalDigitalTwin, f, value)).rejects.toThrow();
    expect(f.queries).toHaveLength(0);
  });
  it.for([null, "owner_typo", "OWNER", 0])(
    "denies a revoked or unknown membership on write",
    async (role) => {
      const f = fixture({ role });
      await expect(run(savePersonalDigitalTwin, f, input())).rejects.toThrow();
      expect(writes(f)).toHaveLength(0);
    },
  );
  it.for([null, "unknown", undefined])(
    "rechecks membership immediately before mutating and fails closed",
    async (secondRole) => {
      const f = fixture({ secondRole });
      await expect(run(savePersonalDigitalTwin, f, input())).rejects.toThrow();
      expect(f.queries).toHaveLength(3);
      expect(writes(f)).toHaveLength(0);
    },
  );
  it("rejects integer version overflow before attempting a write", async () => {
    const original = twin({ version: 2_147_483_647 }),
      f = fixture({ rows: [original] });
    await expect(run(savePersonalDigitalTwin, f, input({ expected: original }))).rejects.toThrow(
      "version limit",
    );
    expect(writes(f)).toHaveLength(0);
  });
});
describe("Digital Twin conflicting bases, ambiguous writes and complete acknowledgement", () => {
  it.for([
    { version: 4 },
    { updated_at: "2026-11-11T23:30:00.123002Z" },
    { work_style: null },
    { inferred: {} },
    { observations: [] },
    { daily_hours: 0 },
    { strengths: ["changed"] },
  ])("detects every full-base mismatch before a write", async (patch) => {
    const f = fixture({ rows: [twin(patch)] });
    await expect(run(savePersonalDigitalTwin, f, input())).rejects.toThrow("changed");
    expect(writes(f)).toHaveLength(0);
  });
  it("a claimed absence cannot overwrite an existing profile", async () => {
    const f = fixture();
    await expect(run(savePersonalDigitalTwin, f, input({ expected: null }))).rejects.toThrow(
      "changed",
    );
    expect(writes(f)).toHaveLength(0);
  });
  it("a claimed existing base cannot create a new profile after deletion", async () => {
    const f = fixture({ rows: [] });
    await expect(run(savePersonalDigitalTwin, f, input())).rejects.toThrow("changed");
    expect(writes(f)).toHaveLength(0);
  });
  it("pre-read failure, even with null data, never becomes an INSERT", async () => {
    const f = fixture({
      rows: [],
      override: (q, result) =>
        q.table === "digital_twins"
          ? { data: null, error: { message: "synthetic pre-read failed" } }
          : result,
    });
    await expect(run(savePersonalDigitalTwin, f, input({ expected: null }))).rejects.toThrow(
      "synthetic pre-read failed",
    );
    expect(writes(f)).toHaveLength(0);
  });
  it("malformed pre-read acknowledgement is not absence", async () => {
    const f = fixture({
      override: (q, result) =>
        q.table === "digital_twins" ? { ...result, data: undefined } : result,
    });
    await expect(run(savePersonalDigitalTwin, f, input())).rejects.toThrow();
    expect(writes(f)).toHaveLength(0);
  });
  it.for(["version", "updated_at"])(
    "a concurrent %s change after pre-read causes CAS zero rows; no fallback INSERT or retry",
    async (field) => {
      const f = fixture({
        beforeWrite: (rows) => {
          if (field === "version") rows[0].version++;
          else rows[0].updated_at = at;
        },
      });
      await expect(run(savePersonalDigitalTwin, f, input())).rejects.toThrow();
      expect(writes(f)).toHaveLength(1);
      expect(f.rows[0].daily_hours).toBe(twin().daily_hours);
    },
  );
  it("a concurrent INSERT after absence returns collision, never UPDATE/UPSERT/retry", async () => {
    const f = fixture({ rows: [], beforeWrite: (rows) => rows.push(twin()) });
    await expect(run(savePersonalDigitalTwin, f, input({ expected: null }))).rejects.toThrow(
      "synthetic unique collision",
    );
    expect(writes(f)).toHaveLength(1);
    expect(action(writes(f)[0], "insert")).toBeDefined();
    expect(f.rows[0].id).toBe(twin().id);
  });
  it("a database write error stays unknown; one attempt, no cleanup delete or replay", async () => {
    const f = fixture({
      override: (q, result) =>
        writing(q) ? { data: null, error: { message: "synthetic write unavailable" } } : result,
    });
    await expect(run(savePersonalDigitalTwin, f, input())).rejects.toThrow(
      "synthetic write unavailable",
    );
    expect(writes(f)).toHaveLength(1);
  });
  it.for([
    null,
    undefined,
    {},
    [],
    { ...twin(), version: 4, updated_at: at, daily_hours: 0 },
    {
      ...twin(),
      version: 4,
      updated_at: at,
      daily_hours: 0,
      audience_type: " Público novo ",
      inferred: {},
    },
    { ...twin(), version: 4, updated_at: earlier, daily_hours: 0, audience_type: " Público novo " },
    {
      ...twin(),
      version: 4,
      updated_at: at,
      daily_hours: 0,
      audience_type: " Público novo ",
      user_id: otherUser,
    },
  ])("requires a complete compatible returned row, never a generic success ACK", async (data) => {
    const f = fixture({ override: (q, result) => (writing(q) ? { ...result, data } : result) });
    await expect(run(savePersonalDigitalTwin, f, input())).rejects.toThrow();
    expect(writes(f)).toHaveLength(1);
  });
  it("accepts a database timestamp with microseconds different from the request clock without truncation", async () => {
    const f = fixture();
    const result = (await run(savePersonalDigitalTwin, f, input())) as {
      recordedAt: string;
      twin: TwinRecord;
    };
    expect(result.recordedAt).toBe(at);
    expect(result.twin.updated_at).toBe(at);
    expect(result.recordedAt).not.toBe(new Date(at).toISOString());
  });
});
