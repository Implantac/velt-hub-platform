import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  confirmTwinSnapshot,
  twinSaveInputSchema,
  twinScopeSchema,
} from "@/lib/digital-twin/contracts";
import { recordDigitalTwin, requireTwinScope } from "@/lib/digital-twin/operations.server";
import { throwIfError } from "./_supabase";

/** Native personal Twin boundary. Legacy Brain-evolution handlers remain separate and unchanged. */
export const getPersonalDigitalTwin = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .validator((input) => twinScopeSchema.parse(input))
  .handler(async ({ data, context: { supabase, userId } }) => {
    await requireTwinScope(supabase, userId, data);
    const result = await supabase
      .from("digital_twins")
      .select("*")
      .eq("workspace_id", data.workspaceId)
      .eq("user_id", userId)
      .maybeSingle();
    throwIfError(result.error);
    return confirmTwinSnapshot(
      { ...data, twin: result.data, checkedAt: new Date().toISOString() },
      data,
      userId,
    );
  });
export const savePersonalDigitalTwin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input) => twinSaveInputSchema.parse(input))
  .handler(({ data, context }) => recordDigitalTwin(context.supabase, context.userId, data));
