import { describe, expect, it } from "vitest";
import {
  twin,
  snapshot,
  otherUser,
  otherWorkspace,
  scope,
  at,
} from "@/lib/digital-twin/__tests__/fixtures";
import { TWIN_TEXT_LIMITS, TWIN_LIST_LIMITS } from "@/lib/digital-twin/contracts";
import {
  canReadTwin,
  parseTwinDraft,
  twinEditor,
  twinEditorMatches,
  twinDate,
  twinOperationScope,
  twinQueryKey,
  twinViewKey,
  twinReadState,
} from "../presentation";

describe("Digital Twin personal cache and read presentation", () => {
  it.for(["owner", "admin", "editor", "viewer"])("recognizes personal membership %s", (role) =>
    expect(canReadTwin(role)).toBe(true),
  );
  it.for([null, undefined, "", "OWNER", "administrator", 0, {}, ["viewer"]])(
    "denies unknown membership %j",
    (role) => expect(canReadTwin(role)).toBe(false),
  );
  it("isolates read, draft, receipt and runtime guard by account AND workspace, not tab/role", () => {
    const a = scope();
    expect(twinQueryKey(a.accountId, a.workspaceId)).not.toEqual(
      twinViewKey(a.accountId, a.workspaceId),
    );
    for (const key of [twinQueryKey, twinViewKey, twinOperationScope]) {
      expect(key(a.accountId, a.workspaceId)).not.toEqual(key(otherUser, a.workspaceId));
      expect(key(a.accountId, a.workspaceId)).not.toEqual(key(a.accountId, otherWorkspace));
    }
  });
  it.each([
    [undefined, false, "loading"],
    [undefined, true, "error"],
    [snapshot({ twin: null }), false, "ready"],
    [snapshot(), true, "stale"],
  ] as const)("keeps loading/failure/absence/stale distinct", (data, isError, expected) =>
    expect(twinReadState({ data, isError })).toBe(expected),
  );
  it("requires an exact full current base before review, not only ID/version", () => {
    const editor = twinEditor(twin());
    expect(twinEditorMatches(editor, snapshot())).toBe(true);
    expect(twinEditorMatches(editor, undefined)).toBe(false);
    expect(twinEditorMatches(editor, snapshot({ twin: null }))).toBe(false);
    expect(twinEditorMatches(editor, snapshot({ twin: twin({ inferred: {} }) }))).toBe(false);
    expect(twinEditorMatches(twinEditor(null), snapshot({ twin: null }))).toBe(true);
  });
  it.each(["pt-BR", "en-US"])("uses Sao Paulo explicitly for dates in %s", (language) => {
    expect(twinDate(at, language)).toContain(language === "pt-BR" ? "20:30" : "8:30");
    expect(twinDate("bad", language)).toBeNull();
  });
});
describe("Digital Twin exact prefill and deliberate changes", () => {
  it("starts with all fields not provided, not an invented 1/2-hour default", () => {
    const editor = twinEditor(null);
    expect(editor.draft.daily_hours).toBe("");
    expect(editor.draft.preferred_formats).toBeNull();
    expect(editor.expected).toBeNull();
    expect(parseTwinDraft(editor)).toMatchObject({
      success: true,
      changes: {},
      needsSave: false,
      changedFields: [],
    });
  });
  it("prefills every field even when work_style is empty or null, without render-time mutation", () => {
    for (const work_style of ["", null]) {
      const row = twin({ work_style, daily_hours: 0 }),
        editor = twinEditor(row);
      expect(editor.draft.audience_type).toBe(row.audience_type);
      expect(editor.draft.daily_hours).toBe("0");
      expect(editor.draft.preferred_formats).toEqual(row.preferred_formats);
      expect(editor.draft.preferred_formats).not.toBe(row.preferred_formats);
      expect(parseTwinDraft(editor)).toMatchObject({
        success: true,
        changes: {},
        needsSave: false,
      });
    }
  });
  it("leaves old oversized, unusual hours/list values untouched while another field changes", () => {
    const row = twin({
        work_style: "x".repeat(500),
        daily_hours: 27.123456789,
        strengths: ["", " \n "],
      }),
      editor = twinEditor(row);
    editor.draft.best_channel = "email";
    expect(parseTwinDraft(editor)).toMatchObject({
      success: true,
      changes: { best_channel: "email" },
      desired: {
        work_style: row.work_style,
        daily_hours: row.daily_hours,
        strengths: row.strengths,
        best_channel: "email",
      },
      needsSave: true,
    });
  });
  it.for(Object.entries(TWIN_TEXT_LIMITS))(
    "validates only a deliberately replaced %s, without trimming or truncation",
    ([field, max]) => {
      const key = field as keyof typeof TWIN_TEXT_LIMITS,
        editor = twinEditor(twin());
      editor.draft[key] = "x".repeat(max + 1);
      expect(parseTwinDraft(editor)).toEqual({ success: false, invalidFields: [key] });
      expect(editor.draft[key]).toHaveLength(max + 1);
      editor.draft[key] = " exact ";
      expect(parseTwinDraft(editor)).toMatchObject({
        success: true,
        changes: { [key]: " exact " },
      });
    },
  );
  it("blank removal is null, but untouched legacy empty text stays empty and whitespace is preserved", () => {
    const editor = twinEditor(twin());
    editor.draft.audience_type = "";
    expect(parseTwinDraft(editor)).toMatchObject({
      success: true,
      changes: { audience_type: null },
      desired: { work_style: "" },
    });
    editor.draft.work_style = " ";
    expect(parseTwinDraft(editor)).toMatchObject({
      success: true,
      changes: { audience_type: null, work_style: " " },
    });
  });
  it.each([
    ["0", 0],
    ["24", 24],
    ["1.5", 1.5],
    ["1,5", 1.5],
    [".25", 0.25],
    [",25", 0.25],
    ["", null],
  ] as const)("parses deliberate hours %s without conflating empty and zero", (raw, value) => {
    const editor = twinEditor(twin());
    editor.draft.daily_hours = raw;
    expect(parseTwinDraft(editor)).toMatchObject({
      success: true,
      changes: { daily_hours: value },
    });
  });
  it.for([
    "-1",
    "25",
    "24.1",
    "1e1",
    "+1",
    " ",
    " 2 ",
    "NaN",
    "Infinity",
    "1,2.3",
    "2h",
    "1.",
    ",",
    "0".repeat(31),
  ])("rejects invalid new hours %j, never Number(empty)||0", (raw) => {
    const editor = twinEditor(twin());
    editor.draft.daily_hours = raw;
    expect(parseTwinDraft(editor)).toEqual({ success: false, invalidFields: ["daily_hours"] });
  });
  it("does not post a semantic no-op after hours formatting changes only", () => {
    const editor = twinEditor(twin({ daily_hours: 1.5 }));
    editor.draft.daily_hours = "1,50";
    expect(parseTwinDraft(editor)).toMatchObject({
      success: true,
      changes: { daily_hours: 1.5 },
      changedFields: [],
      needsSave: false,
    });
  });
  it.for(Object.entries(TWIN_LIST_LIMITS))(
    "keeps %s items exact and distinct from null or no items",
    ([field, max]) => {
      const key = field as keyof typeof TWIN_LIST_LIMITS,
        editor = twinEditor(twin());
      editor.draft[key] = [" a, b\n ", "same", "same"];
      expect(parseTwinDraft(editor)).toMatchObject({
        success: true,
        changes: { [key]: [" a, b\n ", "same", "same"] },
      });
      editor.draft[key] = ["x".repeat(max + 1)];
      expect(parseTwinDraft(editor)).toEqual({ success: false, invalidFields: [key] });
      editor.draft[key] = [""];
      expect(parseTwinDraft(editor)).toEqual({ success: false, invalidFields: [key] });
    },
  );
  it("offers two distinct explicit states: list unknown, and declared no items", () => {
    const editor = twinEditor(twin());
    editor.draft.avoided_formats = [];
    editor.draft.pain_points = null;
    expect(parseTwinDraft(editor)).toMatchObject({
      success: true,
      changes: { avoided_formats: [], pain_points: null },
      changedFields: ["avoided_formats", "pain_points"],
    });
  });
  it("a new zero availability profile is meaningful; a fully blank profile is not written", () => {
    const editor = twinEditor(null);
    expect(parseTwinDraft(editor)).toMatchObject({ needsSave: false });
    editor.draft.daily_hours = "0";
    expect(parseTwinDraft(editor)).toMatchObject({
      success: true,
      needsSave: true,
      changes: { daily_hours: 0 },
      changedFields: ["daily_hours"],
    });
  });
});
