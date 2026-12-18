import {
  TWIN_FIELDS,
  TWIN_MEMBER_ROLES,
  TWIN_TEXT_LIMITS,
  TWIN_LIST_LIMITS,
  twinChangesSchema,
  twinEqual,
  twinValueEqual,
  twinValues,
  type TwinChanges,
  type TwinField,
  type TwinRecord,
  type TwinReceipt,
  type TwinSnapshot,
  type TwinValues,
} from "@/lib/digital-twin/contracts";

export type TwinDraft = {
  work_style: string;
  daily_hours: string;
  audience_type: string;
  best_channel: string;
  monetization_model: string;
  preferred_formats: string[] | null;
  avoided_formats: string[] | null;
  pain_points: string[] | null;
  strengths: string[] | null;
};
export type TwinEditor = { expected: TwinRecord | null; draft: TwinDraft; step: "edit" | "review" };
export type TwinView = { editor: TwinEditor | null; receipt: TwinReceipt | null };
export function twinDraft(values: TwinValues): TwinDraft {
  return {
    work_style: values.work_style ?? "",
    daily_hours: values.daily_hours === null ? "" : String(values.daily_hours),
    audience_type: values.audience_type ?? "",
    best_channel: values.best_channel ?? "",
    monetization_model: values.monetization_model ?? "",
    preferred_formats: values.preferred_formats?.slice() ?? null,
    avoided_formats: values.avoided_formats?.slice() ?? null,
    pain_points: values.pain_points?.slice() ?? null,
    strengths: values.strengths?.slice() ?? null,
  };
}
export function twinEditor(row: TwinRecord | null): TwinEditor {
  return { expected: row, draft: twinDraft(twinValues(row)), step: "edit" };
}
export type TwinDraftResult =
  | {
      success: true;
      changes: TwinChanges;
      desired: TwinValues;
      changedFields: TwinField[];
      needsSave: boolean;
    }
  | { success: false; invalidFields: TwinField[] };
/** Compare raw prefill first: untouched nulls, empty strings, legacy lists and hours are preserved exactly. */
export function parseTwinDraft(editor: TwinEditor): TwinDraftResult {
  const before = twinValues(editor.expected),
    original = twinDraft(before),
    raw: Record<string, unknown> = {};
  for (const field of Object.keys(TWIN_TEXT_LIMITS) as (keyof typeof TWIN_TEXT_LIMITS)[]) {
    if (editor.draft[field] !== original[field])
      raw[field] = editor.draft[field] === "" ? null : editor.draft[field];
  }
  if (editor.draft.daily_hours !== original.daily_hours) {
    const hours = editor.draft.daily_hours;
    if (hours !== "" && (hours.length > 30 || !/^(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(hours)))
      return { success: false, invalidFields: ["daily_hours"] };
    raw.daily_hours = hours === "" ? null : Number(hours.replace(",", "."));
  }
  for (const field of Object.keys(TWIN_LIST_LIMITS) as (keyof typeof TWIN_LIST_LIMITS)[]) {
    if (!twinValueEqual(editor.draft[field], original[field])) raw[field] = editor.draft[field];
  }
  const parsed = twinChangesSchema.safeParse(raw);
  if (!parsed.success)
    return {
      success: false,
      invalidFields: TWIN_FIELDS.filter((field) =>
        parsed.error.issues.some((issue) => issue.path[0] === field),
      ),
    };
  const desired = { ...before, ...parsed.data },
    changedFields = TWIN_FIELDS.filter((field) => !twinValueEqual(before[field], desired[field]));
  return {
    success: true,
    changes: parsed.data,
    desired,
    changedFields,
    needsSave:
      editor.expected === null
        ? TWIN_FIELDS.some((field) => desired[field] !== null)
        : changedFields.length > 0,
  };
}
export const twinQueryKey = (userId: string, workspaceId: string) =>
  ["digital-twin-native", userId, workspaceId, "record"] as const;
export const twinViewKey = (userId: string, workspaceId: string) =>
  ["digital-twin-native", userId, workspaceId, "view"] as const;
export const twinOperationScope = (userId: string, workspaceId: string) =>
  JSON.stringify([userId, workspaceId]);
export const canReadTwin = (role: unknown) => TWIN_MEMBER_ROLES.some((known) => known === role);
export const twinReadState = (query: { data: unknown; isError: boolean }) =>
  query.data === undefined
    ? query.isError
      ? "error"
      : "loading"
    : query.isError
      ? "stale"
      : "ready";
export const twinEditorMatches = (editor: TwinEditor, snapshot: TwinSnapshot | undefined) =>
  snapshot !== undefined && twinEqual(editor.expected, snapshot.twin);
export function twinDate(value: string, language: string) {
  if (!Number.isFinite(Date.parse(value))) return null;
  return new Intl.DateTimeFormat(language.startsWith("en") ? "en-US" : "pt-BR", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "America/Sao_Paulo",
  }).format(Date.parse(value));
}
