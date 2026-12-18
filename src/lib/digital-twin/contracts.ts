import { z } from "zod";

export const TWIN_METHOD = "velt-digital-twin-self-v1";
export const TWIN_MEMBER_ROLES = ["owner", "admin", "editor", "viewer"] as const;
export const TWIN_TEXT_LIMITS = {
  work_style: 80,
  audience_type: 120,
  best_channel: 40,
  monetization_model: 60,
} as const;
export const TWIN_LIST_LIMITS = {
  preferred_formats: 40,
  avoided_formats: 40,
  pain_points: 120,
  strengths: 120,
} as const;
export const TWIN_FIELDS = [
  "work_style",
  "daily_hours",
  "audience_type",
  "best_channel",
  "monetization_model",
  "preferred_formats",
  "avoided_formats",
  "pain_points",
  "strengths",
] as const;
export type TwinField = (typeof TWIN_FIELDS)[number];
export type TwinTextField = keyof typeof TWIN_TEXT_LIMITS;
export type TwinListField = keyof typeof TWIN_LIST_LIMITS;
export type TwinJson = null | boolean | number | string | TwinJson[] | { [key: string]: TwinJson };

/** Bounded original technical JSON, not executable content or verified behavioral evidence. */
export function isTwinJson(value: unknown): value is TwinJson {
  let nodes = 0,
    characters = 0;
  const visit = (item: unknown, depth: number): boolean => {
    if (++nodes > 8_000 || depth > 24) return false;
    if (typeof item === "string") {
      characters += item.length;
      return characters <= 65_536;
    }
    if (item === null || typeof item === "boolean") return true;
    if (typeof item === "number") return Number.isFinite(item);
    if (Array.isArray(item)) return Array.from(item).every((entry) => visit(entry, depth + 1));
    if (
      typeof item !== "object" ||
      (Object.getPrototypeOf(item) !== Object.prototype && Object.getPrototypeOf(item) !== null) ||
      Object.getOwnPropertySymbols(item).length
    )
      return false;
    characters += Object.keys(item).reduce((sum, key) => sum + key.length, 0);
    return characters <= 65_536 && Object.values(item).every((entry) => visit(entry, depth + 1));
  };
  try {
    return visit(value, 0) && JSON.stringify(value).length <= 65_536;
  } catch {
    return false;
  }
}
export function twinJsonToken(value: TwinJson): string {
  if (Array.isArray(value)) return `[${value.map(twinJsonToken).join(",")}]`;
  if (value !== null && typeof value === "object")
    return `{${Object.keys(value)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${twinJsonToken(value[key])}`)
      .join(",")}}`;
  return JSON.stringify(value);
}
const uuid = z.string().uuid();
export const twinTimestamp = z
  .string()
  .datetime({ offset: true })
  .refine((value) => Number.isFinite(Date.parse(value)));
/** Preserve sub-millisecond precision and recognize equivalent timezone/zero-padding spellings. */
export function twinSameInstant(a: string, b: string) {
  const key = (value: string) => {
    if (!twinTimestamp.safeParse(value).success) return null;
    return `${Math.floor(Date.parse(value) / 1000)}:${(/\.(\d+)/.exec(value)?.[1] ?? "").replace(/0+$/, "")}`;
  };
  const first = key(a);
  return first !== null && first === key(b);
}
const legacyText = z.string().max(50_000).nullable();
const legacyList = z.array(z.string().max(2_000)).max(200).nullable();
const technicalJson = z.custom<TwinJson>(isTwinJson, "Invalid or excessive original Twin JSON.");
export const twinRecordSchema = z
  .object({
    id: uuid,
    user_id: uuid,
    workspace_id: uuid,
    work_style: legacyText,
    daily_hours: z.number().finite().nullable(),
    audience_type: legacyText,
    best_channel: legacyText,
    monetization_model: legacyText,
    preferred_formats: legacyList,
    avoided_formats: legacyList,
    pain_points: legacyList,
    strengths: legacyList,
    inferred: technicalJson,
    observations: technicalJson,
    version: z.number().int().min(-2_147_483_648).max(2_147_483_647),
    created_at: twinTimestamp,
    updated_at: twinTimestamp,
  })
  .strict()
  .refine((value) => JSON.stringify(value).length <= 262_144, "Excessive Twin record.");
export type TwinRecord = z.infer<typeof twinRecordSchema>;
export type TwinValues = Pick<TwinRecord, TwinField>;
export const twinScopeSchema = z.object({ accountId: uuid, workspaceId: uuid }).strict();
export type TwinScope = z.infer<typeof twinScopeSchema>;
export function confirmTwinAccount(input: TwinScope, userId: string) {
  if (input.accountId !== userId)
    throw new Error("Digital Twin account changed. No query attempted.");
}
export function confirmTwinRecord(value: unknown, input: TwinScope, userId: string) {
  confirmTwinAccount(input, userId);
  if (value === null) return null;
  const row = twinRecordSchema.parse(value);
  if (row.user_id !== userId || row.workspace_id !== input.workspaceId)
    throw new Error("Personal Digital Twin scope not confirmed.");
  return row;
}
const twinSnapshotSchema = z
  .object({
    accountId: uuid,
    workspaceId: uuid,
    twin: twinRecordSchema.nullable(),
    checkedAt: twinTimestamp,
  })
  .strict();
export type TwinSnapshot = z.infer<typeof twinSnapshotSchema>;
export function confirmTwinSnapshot(value: unknown, input: TwinScope, userId: string) {
  confirmTwinAccount(input, userId);
  const result = twinSnapshotSchema.parse(value);
  if (result.accountId !== userId || result.workspaceId !== input.workspaceId)
    throw new Error("Digital Twin read scope not confirmed.");
  confirmTwinRecord(result.twin, input, userId);
  return result;
}
export function twinValueEqual(a: TwinValues[TwinField], b: TwinValues[TwinField]) {
  return Array.isArray(a) && Array.isArray(b)
    ? a.length === b.length && a.every((value, index) => value === b[index])
    : a === b;
}
export function twinEqual(a: TwinRecord | null, b: TwinRecord | null) {
  if (a === null || b === null) return a === b;
  return (
    a.id === b.id &&
    a.user_id === b.user_id &&
    a.workspace_id === b.workspace_id &&
    a.version === b.version &&
    twinSameInstant(a.created_at, b.created_at) &&
    twinSameInstant(a.updated_at, b.updated_at) &&
    TWIN_FIELDS.every((key) => twinValueEqual(a[key], b[key])) &&
    twinJsonToken(a.inferred) === twinJsonToken(b.inferred) &&
    twinJsonToken(a.observations) === twinJsonToken(b.observations)
  );
}
const newText = (max: number) => z.string().max(max).nullable();
const newList = (max: number) =>
  z
    .array(
      z
        .string()
        .max(max)
        .refine((value) => value.trim().length > 0),
    )
    .max(20)
    .nullable();
/** Only explicitly edited self-report fields; technical metadata is never accepted as a patch. */
export const twinChangesSchema = z
  .object({
    work_style: newText(TWIN_TEXT_LIMITS.work_style),
    daily_hours: z.number().finite().min(0).max(24).nullable(),
    audience_type: newText(TWIN_TEXT_LIMITS.audience_type),
    best_channel: newText(TWIN_TEXT_LIMITS.best_channel),
    monetization_model: newText(TWIN_TEXT_LIMITS.monetization_model),
    preferred_formats: newList(TWIN_LIST_LIMITS.preferred_formats),
    avoided_formats: newList(TWIN_LIST_LIMITS.avoided_formats),
    pain_points: newList(TWIN_LIST_LIMITS.pain_points),
    strengths: newList(TWIN_LIST_LIMITS.strengths),
  })
  .partial()
  .strict()
  .refine(
    (value) => Object.values(value).every((entry) => entry !== undefined),
    "Omit unchanged fields instead of sending undefined.",
  );
export type TwinChanges = z.infer<typeof twinChangesSchema>;
export const twinSaveInputSchema = z
  .object({
    accountId: uuid,
    workspaceId: uuid,
    expected: twinRecordSchema.nullable(),
    changes: twinChangesSchema,
    operationId: uuid,
  })
  .strict();
export type TwinSaveInput = z.infer<typeof twinSaveInputSchema>;
export function twinValues(row: TwinRecord | null): TwinValues {
  return {
    work_style: row?.work_style ?? null,
    daily_hours: row?.daily_hours ?? null,
    audience_type: row?.audience_type ?? null,
    best_channel: row?.best_channel ?? null,
    monetization_model: row?.monetization_model ?? null,
    preferred_formats: row?.preferred_formats ?? null,
    avoided_formats: row?.avoided_formats ?? null,
    pain_points: row?.pain_points ?? null,
    strengths: row?.strengths ?? null,
  };
}
export function twinChange(input: TwinSaveInput, userId: string) {
  const before = confirmTwinRecord(input.expected, input, userId),
    oldValues = twinValues(before),
    desired = { ...oldValues, ...input.changes };
  if (!before && TWIN_FIELDS.every((key) => desired[key] === null))
    throw new Error("Declare at least one Digital Twin field before creating a profile.");
  const changedFields = TWIN_FIELDS.filter((key) => !twinValueEqual(oldValues[key], desired[key]));
  const changed = before === null || changedFields.length > 0;
  return {
    before,
    desired,
    changedFields,
    changed,
    mode: !changed ? ("unchanged" as const) : before ? ("updated" as const) : ("created" as const),
  };
}
const twinReceiptSchema = z
  .object({
    operationId: uuid,
    accountId: uuid,
    workspaceId: uuid,
    mode: z.enum(["created", "updated", "unchanged"]),
    changedFields: z.array(z.enum(TWIN_FIELDS)).max(TWIN_FIELDS.length),
    recordedAt: twinTimestamp.nullable(),
    twin: twinRecordSchema,
  })
  .strict();
export type TwinReceipt = z.infer<typeof twinReceiptSchema>;
export function confirmTwinReceipt(
  value: unknown,
  input: TwinSaveInput,
  userId: string,
  creationTime?: string,
) {
  const result = twinReceiptSchema.parse(value),
    change = twinChange(input, userId),
    row = confirmTwinRecord(result.twin, input, userId)!;
  if (
    result.operationId !== input.operationId ||
    result.accountId !== userId ||
    result.workspaceId !== input.workspaceId ||
    result.mode !== change.mode ||
    JSON.stringify(result.changedFields) !== JSON.stringify(change.changedFields)
  )
    throw new Error("Digital Twin operation receipt not confirmed.");
  if (!change.changed) {
    if (result.recordedAt !== null || !twinEqual(row, change.before))
      throw new Error("Unchanged Digital Twin state not confirmed.");
    return result;
  }
  if (
    !result.recordedAt ||
    !twinSameInstant(row.updated_at, result.recordedAt) ||
    TWIN_FIELDS.some((key) => !twinValueEqual(row[key], change.desired[key]))
  )
    throw new Error("Saved Digital Twin fields or timestamp not confirmed.");
  if (change.before) {
    if (
      row.id !== change.before.id ||
      row.version !== change.before.version + 1 ||
      !twinSameInstant(row.created_at, change.before.created_at) ||
      twinSameInstant(row.updated_at, change.before.updated_at) ||
      twinJsonToken(row.inferred) !== twinJsonToken(change.before.inferred) ||
      twinJsonToken(row.observations) !== twinJsonToken(change.before.observations)
    )
      throw new Error("Updated Digital Twin version or preserved metadata not confirmed.");
  } else if (
    row.id !== input.operationId ||
    row.version !== 1 ||
    !twinSameInstant(row.created_at, row.updated_at) ||
    (creationTime !== undefined && !twinSameInstant(row.created_at, creationTime)) ||
    twinJsonToken(row.inferred) !== "{}" ||
    twinJsonToken(row.observations) !== "[]"
  ) {
    throw new Error("Created Digital Twin defaults not confirmed.");
  }
  return result;
}
