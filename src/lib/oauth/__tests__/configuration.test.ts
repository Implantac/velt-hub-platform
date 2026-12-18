import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  OAuthConfigurationSnapshotSchema,
  OAuthConfigurationProviderSchema,
} from "../configuration";
import {
  assertOAuthProviderConfigured,
  buildOAuthCallbackUri,
  inspectOAuthConfiguration,
  inspectOAuthProviderConfiguration,
} from "../configuration.server";
import { getProvider, listProviders } from "../providers.server";

const workspaceId = "10000000-0000-4000-8000-000000000001";
const actorId = "10000000-0000-4000-8000-000000000002";
const environment = () => ({
  NODE_ENV: "production",
  APP_ORIGIN: "https://velt.example.invalid",
  OAUTH_TOKEN_ENC_KEY: Buffer.alloc(32, 11).toString("base64"),
  SUPABASE_SERVICE_ROLE_KEY: "QA_SERVER_KEY_NOT_A_CREDENTIAL",
  META_APP_ID: "QA_META_CLIENT_NOT_SENT",
  META_APP_SECRET: "QA_META_SECRET_NOT_SENT",
  GOOGLE_CLIENT_ID: "QA_GOOGLE_CLIENT_NOT_SENT",
  GOOGLE_CLIENT_SECRET: "QA_GOOGLE_SECRET_NOT_SENT",
  LINKEDIN_CLIENT_ID: "QA_LINKEDIN_CLIENT_NOT_SENT",
  LINKEDIN_CLIENT_SECRET: "QA_LINKEDIN_SECRET_NOT_SENT",
  TIKTOK_CLIENT_KEY: "QA_TIKTOK_CLIENT_NOT_SENT",
  TIKTOK_CLIENT_SECRET: "QA_TIKTOK_SECRET_NOT_SENT",
});
const fetchSpy = vi.fn(() => {
  throw new Error("Configuration inspection must not send a request");
});
beforeEach(() => {
  fetchSpy.mockClear();
  vi.stubGlobal("fetch", fetchSpy);
});
afterEach(() => {
  expect(fetchSpy).not.toHaveBeenCalled();
  vi.unstubAllGlobals();
});

describe("non-secret local OAuth configuration inspection", () => {
  it.each(OAuthConfigurationProviderSchema.options)(
    "%s reports configuration, never an authorized connection, from an immutable environment",
    (provider) => {
      const env = Object.freeze(environment());
      const actual = inspectOAuthProviderConfiguration(provider, env);
      expect(actual).toEqual({
        provider,
        platform: getProvider(provider).platform,
        status: "configured",
        callbackUri: `${env.APP_ORIGIN}/api/public/oauth/callback/${provider}`,
        missing: [],
        invalid: [],
      });
      const json = JSON.stringify(actual);
      for (const [name, value] of Object.entries(env))
        if (!["APP_ORIGIN", "NODE_ENV"].includes(name)) expect(json).not.toContain(value);
      expect(json).not.toContain('"connected"');
      expect(json).not.toContain('"verified"');
    },
  );
  it("returns exactly six canonical actor/workspace-bound rows and passes the strict public contract", () => {
    const result = inspectOAuthConfiguration({ workspaceId, actorId, env: environment() });
    expect(OAuthConfigurationSnapshotSchema.parse(result)).toEqual(result);
    expect(result.providers.map((row) => row.provider)).toEqual(
      OAuthConfigurationProviderSchema.options,
    );
    expect(result).toMatchObject({ workspaceId, actorId });
  });
  it.each(listProviders())(
    "has requirements for actual registered provider/alias %s",
    (provider) => {
      expect(() => assertOAuthProviderConfigured(provider, environment())).not.toThrow();
      expect(inspectOAuthProviderConfiguration(provider, environment()).platform).toBe(
        getProvider(provider).platform,
      );
    },
  );
  it.each([
    ["google", "youtube"],
    ["youtube", "youtube"],
    ["google_business", "google_business"],
    ["meta", "facebook"],
  ])("preserves the correct platform for %s => %s", (provider, platform) => {
    expect(inspectOAuthProviderConfiguration(provider, environment()).platform).toBe(platform);
    expect(buildOAuthCallbackUri(provider, environment()).endsWith(`/callback/${provider}`)).toBe(
      true,
    );
  });
  it.each(["__proto__", "constructor", "toString", "google/../youtube", "", "unknown"])(
    "does not inspect an unsupported/prototype provider %j",
    (provider) => {
      expect(() => inspectOAuthProviderConfiguration(provider, environment())).toThrow();
      expect(() => buildOAuthCallbackUri(provider, environment())).toThrow();
    },
  );

  const requirements = [
    ["instagram", "META_APP_ID"],
    ["facebook", "META_APP_SECRET"],
    ["google", "GOOGLE_CLIENT_ID"],
    ["google", "GOOGLE_CLIENT_SECRET"],
    ["google_business", "GOOGLE_CLIENT_SECRET"],
    ["linkedin", "LINKEDIN_CLIENT_ID"],
    ["linkedin", "LINKEDIN_CLIENT_SECRET"],
    ["tiktok", "TIKTOK_CLIENT_KEY"],
    ["tiktok", "TIKTOK_CLIENT_SECRET"],
    ["google", "SUPABASE_SERVICE_ROLE_KEY"],
    ["google", "OAUTH_TOKEN_ENC_KEY"],
  ] as const;
  it.each(requirements)("%s requires %s before any authorization attempt", (provider, name) => {
    for (const value of [undefined, "", " \t\n"]) {
      const env: Record<string, string | undefined> = { ...environment(), [name]: value };
      const result = inspectOAuthProviderConfiguration(provider, env);
      expect(result.status).toBe("incomplete");
      expect(result.missing).toContain(name);
      expect(result.invalid).not.toContain(name);
      expect(() => assertOAuthProviderConfigured(provider, env)).toThrow(name);
    }
  });
  it.each(requirements)(
    "%s flags surrounding whitespace in %s without echoing its value",
    (provider, name) => {
      const value = ` ${environment()[name]} `;
      const result = inspectOAuthProviderConfiguration(provider, {
        ...environment(),
        [name]: value,
      });
      expect(result).toMatchObject({ status: "incomplete", invalid: [name] });
      expect(JSON.stringify(result)).not.toContain(value);
    },
  );
  it.each([
    Buffer.alloc(31).toString("base64"),
    Buffer.alloc(33).toString("base64"),
    Buffer.alloc(32).toString("base64url"),
    "not-base64-at-all",
    Buffer.alloc(32).toString("base64") + "!",
  ])("rejects an invalid encryption-key format without disclosing it: case %#", (value) => {
    const env = { ...environment(), OAUTH_TOKEN_ENC_KEY: value };
    expect(inspectOAuthProviderConfiguration("google", env)).toMatchObject({
      status: "incomplete",
      invalid: ["OAUTH_TOKEN_ENC_KEY"],
    });
    expect(() => assertOAuthProviderConfigured("google", env)).toThrow("OAUTH_TOKEN_ENC_KEY");
  });
  it.each([
    "http://velt.example.invalid",
    "https://user:QA_PASSWORD@velt.example.invalid",
    "https://velt.example.invalid/path",
    "https://velt.example.invalid?secret=QA_VALUE",
    "https://velt.example.invalid#QA_FRAGMENT",
    "file:///home/user",
    "javascript:alert(1)",
    "invalid origin",
    " https://velt.example.invalid ",
  ])("rejects an untrusted production origin and never returns it: case %#", (origin) => {
    const env = { ...environment(), APP_ORIGIN: origin };
    expect(inspectOAuthProviderConfiguration("google", env)).toMatchObject({
      status: "incomplete",
      invalid: ["APP_ORIGIN"],
      callbackUri: null,
    });
    const json = JSON.stringify(inspectOAuthProviderConfiguration("google", env));
    expect(json).not.toContain("QA_PASSWORD");
    expect(json).not.toContain("QA_VALUE");
    expect(json).not.toContain("QA_FRAGMENT");
  });
  it.each([undefined, "", " "])("requires explicit APP_ORIGIN in production: %j", (origin) => {
    const env = { ...environment(), APP_ORIGIN: origin };
    expect(
      inspectOAuthProviderConfiguration("google", env, "https://attacker.invalid/app/channels"),
    ).toMatchObject({ status: "incomplete", missing: ["APP_ORIGIN"], callbackUri: null });
  });
  it("allows a trailing slash and uses only a public origin in the exact Google callback", () => {
    expect(
      buildOAuthCallbackUri("google", {
        ...environment(),
        APP_ORIGIN: environment().APP_ORIGIN + "/",
      }),
    ).toBe("https://velt.example.invalid/api/public/oauth/callback/google");
  });
  it("only uses a request-URL fallback outside production and never receives forwarded headers", () => {
    const env = { ...environment(), NODE_ENV: "development", APP_ORIGIN: "" };
    const request = "http://localhost:8080/app/channels?redirect_uri=https://attacker.invalid";
    expect(inspectOAuthProviderConfiguration("google", env, request)).toMatchObject({
      status: "configured",
      callbackUri: "http://localhost:8080/api/public/oauth/callback/google",
    });
    expect(inspectOAuthProviderConfiguration("google", env)).toMatchObject({
      status: "incomplete",
      missing: ["APP_ORIGIN"],
    });
  });
  it("does not require unrelated optional AI, cron, worker or direct-post variables", () => {
    expect(inspectOAuthProviderConfiguration("google", environment()).status).toBe("configured");
    const env = { ...environment(), META_APP_SECRET: "", LINKEDIN_CLIENT_SECRET: "" };
    expect(inspectOAuthProviderConfiguration("google", env).status).toBe("configured");
    expect(inspectOAuthProviderConfiguration("facebook", env).status).toBe("incomplete");
  });
});
