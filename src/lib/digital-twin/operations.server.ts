import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { requireWorkspaceRole } from "@/lib/api/_workspace";
import { throwIfError } from "@/lib/api/_supabase";
import {
  TWIN_MEMBER_ROLES,
  confirmTwinAccount,
  confirmTwinRecord,
  confirmTwinReceipt,
  twinChange,
  twinEqual,
  twinSaveInputSchema,
  type TwinChanges,
  type TwinScope,
} from "./contracts";

export async function requireTwinScope(
  supabase: SupabaseClient<Database>,
  userId: string,
  input: TwinScope,
) {
  confirmTwinAccount(input, userId);
  return requireWorkspaceRole(supabase, input.workspaceId, userId, TWIN_MEMBER_ROLES);
}
/** One current personal row. No UPSERT, delete, hidden Brain event, inference or external call. */
export async function recordDigitalTwin(
  supabase: SupabaseClient<Database>,
  userId: string,
  raw: unknown,
) {
  const input = twinSaveInputSchema.parse(raw),
    change = twinChange(input, userId);
  await requireTwinScope(supabase, userId, input);
  const result = await supabase
    .from("digital_twins")
    .select("*")
    .eq("workspace_id", input.workspaceId)
    .eq("user_id", userId)
    .maybeSingle();
  throwIfError(result.error);
  const current = confirmTwinRecord(result.data, input, userId);
  if (!twinEqual(current, change.before))
    throw new Error("Digital Twin changed. Read and review the current profile.");
  if (change.changed && current?.version === 2_147_483_647)
    throw new Error("Digital Twin version limit reached. No write attempted.");
  const creationTime = !current ? new Date().toISOString() : undefined;
  let twin: unknown = current;
  if (change.changed) {
    // A second preflight narrows membership races; it is not atomic with RLS or the write.
    await requireTwinScope(supabase, userId, input);
    const patch = Object.fromEntries(
      change.changedFields.map((key) => [key, change.desired[key]]),
    ) as TwinChanges;
    const saved = current
      ? await supabase
          .from("digital_twins")
          // Existing touch_updated_at trigger owns updated_at. Do not pretend the request clock is the DB clock.
          .update({ ...patch, version: current.version + 1 })
          .eq("id", current.id)
          .eq("user_id", userId)
          .eq("workspace_id", input.workspaceId)
          .eq("version", current.version)
          .eq("updated_at", current.updated_at)
          .select()
          .single()
      : await supabase
          .from("digital_twins")
          .insert({
            id: input.operationId,
            user_id: userId,
            workspace_id: input.workspaceId,
            ...change.desired,
            version: 1,
            inferred: {},
            observations: [],
            created_at: creationTime!,
            updated_at: creationTime!,
          })
          .select()
          .single();
    throwIfError(saved.error);
    twin = saved.data;
  }
  const row = confirmTwinRecord(twin, input, userId);
  return confirmTwinReceipt(
    {
      operationId: input.operationId,
      accountId: userId,
      workspaceId: input.workspaceId,
      mode: change.mode,
      changedFields: change.changedFields,
      recordedAt: change.changed ? row?.updated_at : null,
      twin: row,
    },
    input,
    userId,
    creationTime,
  );
}
