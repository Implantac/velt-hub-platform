import {
  twinChange,
  twinValues,
  type TwinRecord,
  type TwinSaveInput,
  type TwinReceipt,
  type TwinSnapshot,
} from "../contracts";
export const uid = "50000000-0000-4000-8000-000000000001";
export const otherUser = "50000000-0000-4000-8000-000000000002";
export const workspaceId = "50000000-0000-4000-8000-000000000011";
export const otherWorkspace = "50000000-0000-4000-8000-000000000012";
export const recordId = "50000000-0000-4000-8000-000000000021";
export const operationId = "50000000-0000-4000-8000-000000000022";
export const earlier = "2026-11-11T23:30:00.123001Z";
export const at = "2026-11-12T23:30:00.123456Z";
export const scope = () => ({ accountId: uid, workspaceId });
export function twin(patch: Partial<TwinRecord> = {}): TwinRecord {
  return {
    id: recordId,
    user_id: uid,
    workspace_id: workspaceId,
    work_style: "",
    daily_hours: 1.234567,
    audience_type: " Público original ",
    best_channel: null,
    monetization_model: "serviços",
    preferred_formats: ["texto, com vírgula", "linha\nnova", "repetido", "repetido"],
    avoided_formats: null,
    pain_points: [],
    strengths: [" original "],
    inferred: { legacy: [0, false, null] },
    observations: [{ original: "<b>não verificado</b>" }],
    version: 3,
    created_at: earlier,
    updated_at: earlier,
    ...patch,
  };
}
export const snapshot = (patch: Partial<TwinSnapshot> = {}): TwinSnapshot => ({
  ...scope(),
  twin: twin(),
  checkedAt: at,
  ...patch,
});
export const input = (patch: Partial<TwinSaveInput> = {}): TwinSaveInput => ({
  ...scope(),
  expected: twin(),
  changes: { daily_hours: 0, audience_type: " Público novo " },
  operationId,
  ...patch,
});
export function receipt(request = input(), patch: Partial<TwinReceipt> = {}): TwinReceipt {
  const change = twinChange(request, uid),
    before = change.before;
  const row = change.changed
    ? {
        ...(before ?? {
          id: request.operationId,
          user_id: uid,
          workspace_id: request.workspaceId,
          ...twinValues(null),
          inferred: {},
          observations: [],
          version: 0,
          created_at: at,
          updated_at: at,
        }),
        ...change.desired,
        version: before ? before.version + 1 : 1,
        updated_at: at,
      }
    : before!;
  return {
    ...scope(),
    operationId: request.operationId,
    mode: change.mode,
    changedFields: change.changedFields,
    recordedAt: change.changed ? row.updated_at : null,
    twin: row,
    ...patch,
  };
}
