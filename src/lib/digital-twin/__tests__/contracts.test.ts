import { describe, expect, it } from "vitest";
import {
  TWIN_FIELDS,
  TWIN_METHOD,
  TWIN_TEXT_LIMITS,
  TWIN_LIST_LIMITS,
  isTwinJson,
  twinJsonToken,
  twinSameInstant,
  twinRecordSchema,
  twinScopeSchema,
  confirmTwinRecord,
  confirmTwinSnapshot,
  twinEqual,
  twinChangesSchema,
  twinSaveInputSchema,
  twinChange,
  confirmTwinReceipt,
} from "../contracts";
import {
  twin,
  snapshot,
  input,
  receipt,
  scope,
  uid,
  otherUser,
  workspaceId,
  otherWorkspace,
  operationId,
  at,
  earlier,
} from "./fixtures";

describe("Digital Twin bounded personal record, not inferred facts", () => {
  it("recognizes exactly nine self-report fields and an explicit local methodology identifier", () => {
    expect(TWIN_FIELDS).toHaveLength(9);
    expect(new Set(TWIN_FIELDS).size).toBe(9);
    expect(TWIN_METHOD).toBe("velt-digital-twin-self-v1");
    expect(TWIN_FIELDS).not.toContain("inferred");
    expect(TWIN_FIELDS).not.toContain("observations");
  });
  it("keeps every original field, including zero, null, empty strings, list order/commas/newlines/duplicates and technical JSON", () => {
    const original = twin({ daily_hours: 0 });
    expect(twinRecordSchema.parse(original)).toEqual(original);
  });
  it.for([null, 0, 24, 1.234567890123, -1, 25, 1e100])(
    "does not silently clamp/coerce historical hours %j",
    (daily_hours) => {
      expect(twinRecordSchema.parse(twin({ daily_hours })).daily_hours).toBe(daily_hours);
    },
  );
  it.for([-2_147_483_648, -1, 0, 1, 2_147_483_647])(
    "preserves historical PostgreSQL integer version %j",
    (version) => {
      expect(twinRecordSchema.parse(twin({ version })).version).toBe(version);
    },
  );
  it.for([
    null,
    undefined,
    [],
    {},
    { ...twin(), user_id: "bad" },
    { ...twin(), inferred: undefined },
    { ...twin(), observations: new Map() },
    { ...twin(), daily_hours: "0" },
    { ...twin(), daily_hours: NaN },
    { ...twin(), version: 0.5 },
    { ...twin(), version: 2_147_483_648 },
    { ...twin(), updated_at: "2026-11-12" },
    { ...twin(), extra: true },
    { ...twin(), preferred_formats: [null] },
  ])("rejects malformed records instead of inventing defaults", (value) => {
    expect(twinRecordSchema.safeParse(value).success).toBe(false);
  });
  it("retains long old fields, unusual list entries and non-object technical JSON without truncation", () => {
    const original = twin({
      work_style: "λ".repeat(900),
      strengths: ["", " ", "comma, inside\nline"],
      inferred: false,
      observations: { old: "shape" },
    });
    expect(twinRecordSchema.parse(original)).toEqual(original);
  });
  it("rejects an excessive whole row even when individual legacy limits pass", () => {
    expect(
      twinRecordSchema.safeParse(twin({ preferred_formats: Array(200).fill("x".repeat(2_000)) }))
        .success,
    ).toBe(false);
  });
  it.for([
    null,
    0,
    -1.2,
    true,
    false,
    "",
    [0, false, { old: null }],
    { old: ["x"] },
    JSON.parse('{"__proto__":{"literal":true}}'),
  ])("accepts bounded JSON %j", (value) => expect(isTwinJson(value)).toBe(true));
  it.for([
    undefined,
    Infinity,
    NaN,
    new Date(),
    new Map(),
    () => 1,
    1n,
    { a: undefined },
    "x".repeat(65_537),
    Array(8_001).fill(0),
  ])("rejects non-JSON or excessive original technical data", (value) =>
    expect(isTwinJson(value)).toBe(false),
  );
  it("bounds cyclic/deep original JSON", () => {
    const cyclic: Record<string, unknown> = {};
    cyclic.self = cyclic;
    expect(isTwinJson(cyclic)).toBe(false);
    let deep: unknown = 0;
    for (let n = 0; n < 30; n++) deep = { child: deep };
    expect(isTwinJson(deep)).toBe(false);
  });
  it("normalizes only object-key comparison, not list order, duplicate items or primitive types", () => {
    expect(twinJsonToken({ b: [false, 0], a: 1 })).toBe(twinJsonToken({ a: 1, b: [false, 0] }));
    expect(twinJsonToken([1, 2])).not.toBe(twinJsonToken([2, 1]));
    expect(twinJsonToken("0")).not.toBe(twinJsonToken(0));
  });
});
describe("Digital Twin exact account/workspace reads", () => {
  it("requires explicit account and workspace", () =>
    expect(twinScopeSchema.parse(scope())).toEqual(scope()));
  it.for([
    null,
    undefined,
    {},
    { workspaceId },
    { ...scope(), accountId: "bad" },
    { ...scope(), userId: uid },
  ])("rejects ambiguous scope", (value) =>
    expect(twinScopeSchema.safeParse(value).success).toBe(false),
  );
  it("accepts only an explicit null as confirmed absence", () => {
    expect(confirmTwinRecord(null, scope(), uid)).toBeNull();
    expect(confirmTwinSnapshot(snapshot({ twin: null }), scope(), uid).twin).toBeNull();
  });
  it.for([undefined, {}, [], twin({ user_id: otherUser }), twin({ workspace_id: otherWorkspace })])(
    "does not turn a malformed or foreign row into absence",
    (value) => expect(() => confirmTwinRecord(value, scope(), uid)).toThrow(),
  );
  it.for([
    undefined,
    null,
    [],
    {},
    { ...snapshot(), twin: undefined },
    { ...snapshot(), checkedAt: "bad" },
    snapshot({ accountId: otherUser }),
    snapshot({ workspaceId: otherWorkspace }),
    snapshot({ twin: twin({ user_id: otherUser }) }),
    snapshot({ twin: twin({ workspace_id: otherWorkspace }) }),
    { ...snapshot(), count: 1 },
  ])("rejects incomplete or foreign snapshot", (value) =>
    expect(() => confirmTwinSnapshot(value, scope(), uid)).toThrow(),
  );
  it("rejects a response dispatched under a newly changed Auth account", () => {
    expect(() =>
      confirmTwinSnapshot(
        snapshot({ accountId: otherUser, twin: twin({ user_id: otherUser }) }),
        scope(),
        otherUser,
      ),
    ).toThrow();
  });
});
describe("Digital Twin complete base, timestamps and identity", () => {
  it("distinguishes missing from every present record", () => {
    expect(twinEqual(null, null)).toBe(true);
    expect(twinEqual(twin(), null)).toBe(false);
    expect(twinEqual(null, twin())).toBe(false);
    expect(twinEqual(twin(), twin())).toBe(true);
  });
  it.for([
    { id: operationId },
    { user_id: otherUser },
    { workspace_id: otherWorkspace },
    { version: 4 },
    { created_at: at },
    { updated_at: at },
    { work_style: null },
    { daily_hours: 0 },
    { audience_type: "new" },
    { best_channel: "" },
    { monetization_model: null },
    { preferred_formats: ["different"] },
    { avoided_formats: [] },
    { pain_points: null },
    { strengths: ["original"] },
    { inferred: [] },
    { observations: {} },
  ])("detects a change in each full-base field", (patch) =>
    expect(twinEqual(twin(), twin(patch))).toBe(false),
  );
  it("compares JSON object keys semantically but preserves list order and duplicates", () => {
    expect(twinEqual(twin({ inferred: { a: 1, b: 2 } }), twin({ inferred: { b: 2, a: 1 } }))).toBe(
      true,
    );
    expect(twinEqual(twin({ strengths: ["a", "b"] }), twin({ strengths: ["b", "a"] }))).toBe(false);
    expect(twinEqual(twin({ strengths: ["a", "a"] }), twin({ strengths: ["a"] }))).toBe(false);
  });
  it.each([
    ["2026-11-12T15:04:05.123456Z", "2026-11-12T12:04:05.123456-03:00"],
    ["2026-11-12T15:04:05.100000Z", "2026-11-12T15:04:05.1Z"],
    ["2026-11-12T15:04:05Z", "2026-11-12T15:04:05.000000+00:00"],
  ])("recognizes equivalent timestamp spellings %s", (a, b) =>
    expect(twinSameInstant(a, b)).toBe(true),
  );
  it.each([
    ["bad", "bad"],
    [earlier, at],
    ["2026-11-12T15:04:05.123001Z", "2026-11-12T15:04:05.123002Z"],
    ["2026-11-12T15:04:05.000001Z", "2026-11-12T15:04:05Z"],
  ])("does not lose microseconds %s", (a, b) => expect(twinSameInstant(a, b)).toBe(false));
});
describe("Digital Twin explicit bounded patches", () => {
  it.for([0, 24, 0.25, 1.234567, null])(
    "accepts declared hours without fabricated default: %j",
    (daily_hours) => expect(twinChangesSchema.parse({ daily_hours })).toEqual({ daily_hours }),
  );
  it.for([-1, 24.001, Infinity, NaN, "0", "", undefined])(
    "rejects invalid explicit hours %j",
    (daily_hours) => expect(twinChangesSchema.safeParse({ daily_hours }).success).toBe(false),
  );
  it.for(Object.entries(TWIN_TEXT_LIMITS))(
    "enforces new text limit for %s only when patched",
    ([field, max]) => {
      expect(twinChangesSchema.safeParse({ [field]: "x".repeat(max) }).success).toBe(true);
      expect(twinChangesSchema.safeParse({ [field]: "x".repeat(max + 1) }).success).toBe(false);
      expect(twinChangesSchema.parse({ [field]: null })).toEqual({ [field]: null });
    },
  );
  it.for(Object.entries(TWIN_LIST_LIMITS))(
    "enforces new list limit for %s and keeps all item characters/order",
    ([field, max]) => {
      expect(twinChangesSchema.parse({ [field]: [" a, b\n ", "duplicate", "duplicate"] })).toEqual({
        [field]: [" a, b\n ", "duplicate", "duplicate"],
      });
      expect(
        twinChangesSchema.safeParse({ [field]: Array(20).fill("x".repeat(max)) }).success,
      ).toBe(true);
      expect(twinChangesSchema.safeParse({ [field]: Array(21).fill("x") }).success).toBe(false);
      expect(twinChangesSchema.safeParse({ [field]: ["x".repeat(max + 1)] }).success).toBe(false);
      expect(twinChangesSchema.safeParse({ [field]: [""] }).success).toBe(false);
      expect(twinChangesSchema.safeParse({ [field]: [" \n "] }).success).toBe(false);
      expect(twinChangesSchema.parse({ [field]: [] })).toEqual({ [field]: [] });
    },
  );
  it.for([
    null,
    [],
    { inferred: {} },
    { observations: [] },
    { version: 3 },
    { id: operationId },
    { updated_at: at },
    { work_style: undefined },
  ])("rejects uncontrolled patch content", (changes) =>
    expect(twinChangesSchema.safeParse(changes).success).toBe(false),
  );
  it.for([
    null,
    undefined,
    {},
    { ...input(), expected: undefined },
    { ...input(), operationId: "bad" },
    { ...input(), changes: undefined },
    { ...input(), inferred: {} },
  ])("rejects blind or malformed write input", (value) =>
    expect(twinSaveInputSchema.safeParse(value).success).toBe(false),
  );
  it("distinguishes create, update and exact no-op without normalizing null/empty or technical data", () => {
    expect(twinChange(input({ expected: null }), uid).mode).toBe("created");
    expect(twinChange(input(), uid).changedFields).toEqual(["daily_hours", "audience_type"]);
    expect(twinChange(input({ changes: {} }), uid)).toMatchObject({
      mode: "unchanged",
      changed: false,
      changedFields: [],
    });
    expect(twinChange(input({ changes: { work_style: "" } }), uid).mode).toBe("unchanged");
    expect(twinChange(input({ changes: { work_style: null } }), uid).mode).toBe("updated");
  });
  it("an explicit empty list is not an unknown list", () => {
    expect(twinChange(input({ changes: { avoided_formats: [] } }), uid).changedFields).toEqual([
      "avoided_formats",
    ]);
  });
  it.for([{}, { daily_hours: null }, { work_style: null, strengths: null }])(
    "refuses a default empty profile with all fields absent",
    (changes) => expect(() => twinChange(input({ expected: null, changes }), uid)).toThrow(),
  );
  it("allows a meaningful zero or a declared no-items list on creation", () => {
    expect(twinChange(input({ expected: null, changes: { daily_hours: 0 } }), uid).mode).toBe(
      "created",
    );
    expect(twinChange(input({ expected: null, changes: { strengths: [] } }), uid).mode).toBe(
      "created",
    );
  });
  it.for([
    input({ accountId: otherUser }),
    input({ expected: twin({ user_id: otherUser }) }),
    input({ expected: twin({ workspace_id: otherWorkspace }) }),
    input({ accountId: otherUser, expected: null }),
  ])("rejects foreign expected identity before planning a change", (request) =>
    expect(() => twinChange(request, uid)).toThrow(),
  );
});
describe("Digital Twin strict full receipts", () => {
  it("confirms returned fields, exact preserved metadata and a new version with DB-owned timestamp", () => {
    expect(confirmTwinReceipt(receipt(), input(), uid)).toEqual(receipt());
  });
  it("confirms creation defaults and ID/date explicitly, not a fabricated predecessor", () => {
    const request = input({ expected: null });
    expect(confirmTwinReceipt(receipt(request), request, uid, at).twin.version).toBe(1);
  });
  it("confirms an unchanged receipt without a version, metadata, clock or field rewrite", () => {
    const request = input({ changes: {} });
    expect(confirmTwinReceipt(receipt(request), request, uid)).toMatchObject({
      mode: "unchanged",
      recordedAt: null,
      twin: twin(),
    });
  });
  it.for([
    null,
    undefined,
    {},
    { ...receipt(), operationId: twin().id },
    { ...receipt(), accountId: otherUser },
    { ...receipt(), workspaceId: otherWorkspace },
    { ...receipt(), mode: "created" },
    { ...receipt(), changedFields: ["audience_type", "daily_hours"] },
    { ...receipt(), changedFields: ["daily_hours", "daily_hours"] },
    { ...receipt(), recordedAt: null },
    { ...receipt(), recordedAt: earlier },
    { ...receipt(), extra: true },
    { ...receipt(), twin: { ...receipt().twin, user_id: otherUser } },
    { ...receipt(), twin: { ...receipt().twin, workspace_id: otherWorkspace } },
    { ...receipt(), twin: { ...receipt().twin, id: operationId } },
    { ...receipt(), twin: { ...receipt().twin, daily_hours: 2 } },
    { ...receipt(), twin: { ...receipt().twin, work_style: null } },
    { ...receipt(), twin: { ...receipt().twin, created_at: at } },
    { ...receipt(), twin: { ...receipt().twin, updated_at: earlier } },
    { ...receipt(), twin: { ...receipt().twin, version: 3 } },
    { ...receipt(), twin: { ...receipt().twin, version: 5 } },
    { ...receipt(), twin: { ...receipt().twin, inferred: {} } },
    { ...receipt(), twin: { ...receipt().twin, observations: [] } },
    { ...receipt(), twin: { ...receipt().twin, strengths: null } },
    { ...receipt(), twin: { ...receipt().twin, preferred_formats: ["lost"] } },
  ])("rejects incomplete, foreign or inexact update acknowledgement", (value) =>
    expect(() => confirmTwinReceipt(value, input(), uid)).toThrow(),
  );
  it.for([
    { id: twin().id },
    { version: 2 },
    { inferred: [] },
    { observations: {} },
    { created_at: earlier },
  ])("rejects forged creation defaults", (patch) => {
    const request = input({ expected: null }),
      ack = receipt(request);
    expect(() =>
      confirmTwinReceipt({ ...ack, twin: { ...ack.twin, ...patch } }, request, uid, at),
    ).toThrow();
  });
  it("does not accept a changed no-op or an unexpected timestamp on no-op", () => {
    const request = input({ changes: {} }),
      ack = receipt(request);
    expect(() => confirmTwinReceipt({ ...ack, recordedAt: at }, request, uid)).toThrow();
    expect(() =>
      confirmTwinReceipt({ ...ack, twin: { ...ack.twin, work_style: null } }, request, uid),
    ).toThrow();
  });
});
