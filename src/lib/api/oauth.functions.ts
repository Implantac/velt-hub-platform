import { createServerFn } from "@tanstack/react-start";
import { getRequest, setCookie } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { getProvider, listProviders } from "@/lib/oauth/providers.server";
import {
  assertOAuthProviderConfigured,
  buildOAuthCallbackUri,
  inspectOAuthConfiguration,
} from "@/lib/oauth/configuration.server";
import {
  signState,
  verifyState,
  stateCookieName,
  stateCookieValue,
  STATE_COOKIE_PATH,
  STATE_TTL_SECONDS,
} from "@/lib/oauth/state.server";
import { throwIfError } from "./_supabase";
import { requireWorkspaceRole, assertBrandInWorkspace } from "./_workspace";
import { WORKSPACE_MANAGE_ROLES } from "@/lib/workspace/permissions";

/** Read-only, administrator-scoped configuration. This does not validate provider credentials. */
export const getOAuthConfiguration = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ workspaceId: z.string().uuid() }).strict().parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    await requireWorkspaceRole(supabase, data.workspaceId, userId, WORKSPACE_MANAGE_ROLES);
    return inspectOAuthConfiguration({
      workspaceId: data.workspaceId,
      actorId: userId,
      env: process.env,
      requestUrl: getRequest().url,
    });
  });

/**
 * Returns the URL the user must visit to authorize the connection.
 * The caller is responsible for navigating window.location to it.
 */
export const startOAuthConnect = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z
      .object({
        workspaceId: z.string().uuid(),
        provider: z
          .string()
          .min(2)
          .max(40)
          .regex(/^[a-z0-9_-]+$/),
        brandId: z.string().uuid().optional(),
        channelId: z.string().uuid().optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    await requireWorkspaceRole(supabase, data.workspaceId, userId, WORKSPACE_MANAGE_ROLES);
    await assertBrandInWorkspace(supabase, data.workspaceId, data.brandId);

    const provider = getProvider(data.provider);
    const requestUrl = getRequest().url;
    assertOAuthProviderConfigured(data.provider, process.env, requestUrl);
    let brandId = data.brandId ?? null;
    if (data.channelId) {
      const { data: target, error: targetError } = await supabase
        .from("channels")
        .select("id,platform,external_id,brand_id")
        .eq("id", data.channelId)
        .eq("workspace_id", data.workspaceId)
        .maybeSingle();
      throwIfError(targetError);
      if (!target?.external_id || target.platform !== provider.platform)
        throw new Error("A reconexão exige o mesmo canal e plataforma neste workspace.");
      brandId = data.brandId ?? target.brand_id;
      await assertBrandInWorkspace(supabase, data.workspaceId, brandId ?? undefined);
    }
    const redirectUri = buildOAuthCallbackUri(data.provider, process.env, requestUrl);
    const state = signState({
      workspaceId: data.workspaceId,
      userId,
      provider: data.provider,
      brandId,
      channelId: data.channelId ?? null,
      redirectUri,
    });
    const url = provider.authUrl({ state, redirectUri });
    const { data: attemptId, error } = await supabase.rpc("register_oauth_authorization", {
      _workspace_id: data.workspaceId,
      _provider: data.provider,
      _platform: provider.platform,
      _brand_id: brandId,
      _channel_id: data.channelId ?? null,
      _state_hash: stateCookieValue(state),
      _redirect_uri: redirectUri,
      _expires_at: new Date(verifyState(state).exp * 1000).toISOString(),
    });
    throwIfError(error);
    if (!z.string().uuid().safeParse(attemptId).success)
      throw new Error("Não foi possível registrar esta autorização. Inicie novamente em Canais.");
    setCookie(stateCookieName(data.provider), stateCookieValue(state), {
      httpOnly: true,
      secure: new URL(redirectUri).protocol === "https:",
      sameSite: "lax",
      path: STATE_COOKIE_PATH,
      maxAge: STATE_TTL_SECONDS,
    });
    return { url };
  });

export const listOAuthProviders = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async () => {
    return { providers: listProviders() };
  });

export const disconnectChannel = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ channelId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: channel, error: readError } = await supabase
      .from("channels")
      .select("id,workspace_id")
      .eq("id", data.channelId)
      .maybeSingle();
    throwIfError(readError);
    if (!channel) throw new Error("Canal não encontrado neste workspace.");
    await requireWorkspaceRole(supabase, channel.workspace_id, userId, WORKSPACE_MANAGE_ROLES);
    const { data: row, error } = await supabase.rpc("disconnect_oauth_channel", {
      _channel_id: data.channelId,
    });
    throwIfError(error);
    if (!row || row.id !== data.channelId || row.status !== "disconnected")
      throw new Error("Desconexão não confirmada.");
    return row;
  });
