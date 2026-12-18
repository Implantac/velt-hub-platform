import type { Channel } from "@/lib/api/_types";
import {
  OAUTH_PROVIDER_PLATFORMS,
  OAuthConfigurationProviderSchema,
  type OAuthConfigurationSnapshot,
  type OAuthConfigurationProvider,
} from "@/lib/oauth/configuration";

export const workspaceId = "20000000-0000-4000-8000-000000000001";
export const actorId = "20000000-0000-4000-8000-000000000002";
export const otherId = "20000000-0000-4000-8000-000000000099";
export const channel: Channel = {
  id: "20000000-0000-4000-8000-000000000003",
  workspace_id: workspaceId,
  brand_id: null,
  brand: null,
  platform: "youtube",
  external_id: null,
  handle: "@QA_PROFILE_NOT_CONNECTED",
  status: "disconnected",
  metadata: {},
  connected_at: null,
  created_at: "2026-11-12T00:00:00Z",
  updated_at: "2026-11-12T00:00:00Z",
  last_synced_at: null,
  oauth_revoked_at: null,
  oauth_authorization_started_at: null,
  authorization_issue: null,
};
export function snapshot(incomplete?: OAuthConfigurationProvider): OAuthConfigurationSnapshot {
  return {
    actorId,
    workspaceId,
    providers: OAuthConfigurationProviderSchema.options.map((provider) => ({
      provider,
      platform: OAUTH_PROVIDER_PLATFORMS[provider],
      status: provider === incomplete ? "incomplete" : "configured",
      missing: provider === incomplete ? ["GOOGLE_CLIENT_SECRET"] : [],
      invalid: [],
      callbackUri: `https://velt.example.invalid/api/public/oauth/callback/${provider}`,
    })),
  };
}
