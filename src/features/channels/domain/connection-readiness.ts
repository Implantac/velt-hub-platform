import type { Channel } from "@/lib/api/_types";
import {
  OAuthConfigurationProviderSchema,
  OAuthConfigurationSnapshotSchema,
  OAUTH_PROVIDER_PLATFORMS,
  type OAuthConfigurationSnapshot,
  type OAuthConfigurationProvider,
} from "@/lib/oauth/configuration";

export type ConfigurationView =
  | { state: "restricted" | "checking" | "unavailable"; snapshot?: never }
  | { state: "checked"; snapshot: OAuthConfigurationSnapshot };

export function configurationView({
  canManage,
  actorId,
  workspaceId,
  pending,
  fetching,
  error,
  data,
}: {
  canManage: boolean;
  actorId: string | null | undefined;
  workspaceId: string | null | undefined;
  pending: boolean;
  fetching: boolean;
  error: boolean;
  data: unknown;
}): ConfigurationView {
  if (!canManage || !actorId || !workspaceId) return { state: "restricted" };
  if (pending || fetching) return { state: "checking" };
  if (error) return { state: "unavailable" };
  const parsed = OAuthConfigurationSnapshotSchema.safeParse(data);
  if (!parsed.success || parsed.data.workspaceId !== workspaceId || parsed.data.actorId !== actorId)
    return { state: "unavailable" };
  return { state: "checked", snapshot: parsed.data };
}

export function providerAvailability(view: ConfigurationView, provider: string) {
  if (view.state !== "checked") return view.state;
  return (
    view.snapshot.providers.find((item) => item.provider === provider)?.status ?? "unavailable"
  );
}

export type ConnectionAvailability = ReturnType<typeof providerAvailability>;

/** An intent is actor/workspace-bound. A public handle never pins a provider identity. */
export interface AuthorizationIntent {
  actorId: string;
  workspaceId: string;
  provider: OAuthConfigurationProvider;
  platform: (typeof OAUTH_PROVIDER_PLATFORMS)[OAuthConfigurationProvider];
  channelId?: string;
  externalId?: string;
  displayName?: string;
  manualProfile: boolean;
}

export function createAuthorizationIntent(
  actorId: string | null,
  workspaceId: string | null,
  providerName: string,
  channel?: Channel,
): AuthorizationIntent | null {
  const parsed = OAuthConfigurationProviderSchema.safeParse(providerName);
  if (!actorId || !workspaceId || !parsed.success) return null;
  const provider = parsed.data;
  const platform = OAUTH_PROVIDER_PLATFORMS[provider];
  if (channel && (channel.workspace_id !== workspaceId || channel.platform !== platform))
    return null;
  const externalId = channel?.external_id?.trim() || undefined;
  return {
    actorId,
    workspaceId,
    provider,
    platform,
    ...(externalId ? { channelId: channel!.id, externalId } : {}),
    ...(channel?.handle ? { displayName: channel.handle } : {}),
    manualProfile: !!channel && !externalId,
  };
}

export function canAuthorizeIntent(
  intent: AuthorizationIntent | null,
  view: ConfigurationView,
  actorId: string | null,
  workspaceId: string | null,
  canManage: boolean,
): intent is AuthorizationIntent {
  return !!(
    intent &&
    canManage &&
    intent.actorId === actorId &&
    intent.workspaceId === workspaceId &&
    providerAvailability(view, intent.provider) === "configured"
  );
}

/** A malformed/foreign transport response is not permission to navigate the browser. */
export function allowedAuthorizationRedirect(provider: OAuthConfigurationProvider, value: unknown) {
  if (typeof value !== "string" || value.length > 20_000) return false;
  try {
    const url = new URL(value);
    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      url.port ||
      url.hash ||
      !url.searchParams.get("state")
    )
      return false;
    switch (provider) {
      case "google":
      case "google_business":
        return url.hostname === "accounts.google.com" && url.pathname === "/o/oauth2/v2/auth";
      case "facebook":
      case "instagram":
        return (
          url.hostname === "www.facebook.com" && /^\/v\d+\.\d+\/dialog\/oauth$/.test(url.pathname)
        );
      case "linkedin":
        return url.hostname === "www.linkedin.com" && url.pathname === "/oauth/v2/authorization";
      case "tiktok":
        return url.hostname === "www.tiktok.com" && /^\/v2\/auth\/authorize\/?$/.test(url.pathname);
    }
  } catch {
    return false;
  }
}

const RETURN_ERRORS = [
  "provider_denied",
  "connection_failed",
  "account_selection_required",
  "no_eligible_account",
  "provider_unavailable",
  "authorization_used",
] as const;

/** Query parameters are notices, never evidence of an authorized/saved channel. */
export function oauthReturnNotice(search: string) {
  const params = new URLSearchParams(search);
  const error = params.get("oauth_error");
  if (error !== null)
    return {
      kind: "error" as const,
      error: RETURN_ERRORS.find((known) => known === error) ?? "connection_failed",
    };
  return params.has("oauth_connected") ? { kind: "returned" as const } : null;
}
