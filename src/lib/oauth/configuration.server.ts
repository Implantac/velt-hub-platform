/** Local configuration inspection only: never tests credentials, fetches a provider or writes state. */
import {
  OAuthConfigurationProviderSchema,
  OAUTH_PROVIDER_PLATFORMS,
  type OAuthConfigurationSnapshot,
  type OAuthEnvironmentName,
  type OAuthConfigurationProvider,
  type OAuthProviderConfiguration,
} from "./configuration";

type Environment = Readonly<Record<string, string | undefined>>;
const REQUIREMENTS = {
  instagram: ["META_APP_ID", "META_APP_SECRET"],
  facebook: ["META_APP_ID", "META_APP_SECRET"],
  google: ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"],
  tiktok: ["TIKTOK_CLIENT_KEY", "TIKTOK_CLIENT_SECRET"],
  linkedin: ["LINKEDIN_CLIENT_ID", "LINKEDIN_CLIENT_SECRET"],
  google_business: ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"],
} as const satisfies Record<OAuthConfigurationProvider, readonly OAuthEnvironmentName[]>;

function canonicalProvider(provider: string): OAuthConfigurationProvider {
  return OAuthConfigurationProviderSchema.parse(
    provider === "youtube" ? "google" : provider === "meta" ? "facebook" : provider,
  );
}

/** Same resolver for diagnostics and the actual signed authorization attempt. */
export function buildOAuthCallbackUri(
  provider: string,
  env: Environment,
  requestUrl?: string,
): string {
  canonicalProvider(provider);
  const configured = env.APP_ORIGIN?.replace(/\/$/, "");
  if (configured) {
    const origin = new URL(configured);
    if (
      !["https:", "http:"].includes(origin.protocol) ||
      origin.username ||
      origin.password ||
      origin.pathname !== "/" ||
      origin.search ||
      origin.hash ||
      configured !== configured.trim() ||
      (env.NODE_ENV === "production" && origin.protocol !== "https:")
    )
      throw new Error("APP_ORIGIN must be a trusted origin (HTTPS in production)");
    return `${origin.origin}/api/public/oauth/callback/${provider}`;
  }
  if (env.NODE_ENV === "production" || !requestUrl)
    throw new Error("APP_ORIGIN must be configured for OAuth callbacks");

  // Development only: never consume x-forwarded-host/proto or a client redirect argument.
  const request = new URL(requestUrl);
  if (!["https:", "http:"].includes(request.protocol) || request.username || request.password)
    throw new Error("APP_ORIGIN fallback is invalid");
  return `${request.origin}/api/public/oauth/callback/${provider}`;
}

export function inspectOAuthProviderConfiguration(
  name: string,
  env: Environment,
  requestUrl?: string,
): OAuthProviderConfiguration {
  const provider = canonicalProvider(name);
  const missing: OAuthEnvironmentName[] = [];
  const invalid: OAuthEnvironmentName[] = [];
  let callbackUri: string | null = null;
  try {
    // The public snapshot uses canonical provider names, including Google's YouTube callback.
    callbackUri = buildOAuthCallbackUri(provider, env, requestUrl);
  } catch {
    (env.APP_ORIGIN?.trim() ? invalid : missing).push("APP_ORIGIN");
  }
  const required: readonly OAuthEnvironmentName[] = [
    "OAUTH_TOKEN_ENC_KEY",
    "SUPABASE_SERVICE_ROLE_KEY",
    ...REQUIREMENTS[provider],
  ];
  for (const name of required) {
    const value = env[name];
    if (!value?.trim()) {
      missing.push(name);
      continue;
    }
    if (value !== value.trim()) {
      invalid.push(name);
      continue;
    }
    if (
      name === "OAUTH_TOKEN_ENC_KEY" &&
      (!/^[A-Za-z0-9+/]{43}=$/.test(value) || Buffer.from(value, "base64").length !== 32)
    )
      invalid.push(name);
  }
  return {
    provider,
    platform: OAUTH_PROVIDER_PLATFORMS[provider],
    status: missing.length || invalid.length ? "incomplete" : "configured",
    missing,
    invalid,
    callbackUri,
  };
}

export function inspectOAuthConfiguration({
  workspaceId,
  actorId,
  env,
  requestUrl,
}: {
  workspaceId: string;
  actorId: string;
  env: Environment;
  requestUrl?: string;
}): OAuthConfigurationSnapshot {
  return {
    workspaceId,
    actorId,
    providers: OAuthConfigurationProviderSchema.options.map((provider) =>
      inspectOAuthProviderConfiguration(provider, env, requestUrl),
    ),
  };
}

/** No URL, cookie, signed state or authorization record may be created without these checks. */
export function assertOAuthProviderConfigured(
  provider: string,
  env: Environment,
  requestUrl?: string,
): void {
  const configuration = inspectOAuthProviderConfiguration(provider, env, requestUrl);
  if (configuration.status !== "configured")
    throw new Error(
      `OAuth configuration incomplete: ${[...configuration.missing, ...configuration.invalid].join(", ")}.`,
    );
}
