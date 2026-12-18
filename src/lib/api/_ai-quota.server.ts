import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";

export interface AIUsageContext {
  supabase: SupabaseClient<Database>;
  workspaceId: string;
  userId: string;
}

const quotaDecisionSchema = z.object({
  allowed: z.boolean(),
  scope: z.enum(["user_hour", "workspace_day"]).nullable().optional(),
  retry_at: z.string().datetime({ offset: true }).nullable().optional(),
});

/**
 * Reserve one shared usage slot before any provider request. The SECURITY DEFINER
 * RPC independently checks auth.uid() and the workspace role, then increments
 * user/hour and workspace/day counters in one transaction. A failed/missing RPC
 * is fail-closed: AI is not called without the shared guard.
 */
export async function reserveAIUsage(context: AIUsageContext): Promise<void> {
  const { data, error } = await context.supabase.rpc("consume_workspace_ai_quota", {
    _workspace_id: context.workspaceId,
  });
  if (error) {
    throw new Error(
      "Não foi possível confirmar a cota compartilhada de IA. A chamada não foi enviada.",
    );
  }

  const decision = quotaDecisionSchema.safeParse(data);
  if (!decision.success) {
    throw new Error(
      "Não foi possível confirmar a cota compartilhada de IA. A chamada não foi enviada.",
    );
  }
  if (!decision.data.allowed) {
    const retryAt = decision.data.retry_at ? new Date(decision.data.retry_at) : null;
    const retryIn = retryAt
      ? Math.max(1, Math.ceil((retryAt.getTime() - Date.now()) / 60_000))
      : null;
    const suffix = retryIn ? ` Tente novamente em aproximadamente ${retryIn} min.` : "";
    throw new Error(`Limite compartilhado de uso de IA atingido.${suffix}`);
  }
}
