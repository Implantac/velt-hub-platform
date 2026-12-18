import { describe, expect, it } from "vitest";
import {
  allowedAuthorizationRedirect,
  canAuthorizeIntent,
  configurationView,
  createAuthorizationIntent,
  oauthReturnNotice,
  providerAvailability,
  type ConfigurationView,
} from "../domain/connection-readiness";
import { actorId, workspaceId, otherId, channel, snapshot } from "./configuration-fixtures";

const viewInput = () => ({
  canManage: true,
  actorId,
  workspaceId,
  pending: false,
  fetching: false,
  error: false,
  data: snapshot(),
});
const checked = (): ConfigurationView => ({ state: "checked", snapshot: snapshot() });

describe("workspace/account-scoped fail-closed OAuth presentation", () => {
  it("only unlocks exactly configured providers after a valid current response", () => {
    const view = configurationView({ ...viewInput(), data: snapshot("google") });
    expect(view.state).toBe("checked");
    expect(providerAvailability(view, "google")).toBe("incomplete");
    expect(providerAvailability(view, "facebook")).toBe("configured");
    expect(providerAvailability(view, "youtube")).toBe("unavailable");
    expect(providerAvailability(view, "__proto__")).toBe("unavailable");
  });
  it.each([{ canManage: false }, { actorId: null }, { workspaceId: null }])(
    "does not expose cached admin configuration to a restricted context: %j",
    (patch) => {
      expect(configurationView({ ...viewInput(), ...patch })).toEqual({ state: "restricted" });
    },
  );
  it.each([{ pending: true }, { fetching: true }, { fetching: true, error: true }])(
    "does not reuse stale readiness while checking: %j",
    (patch) => {
      expect(configurationView({ ...viewInput(), ...patch })).toEqual({ state: "checking" });
    },
  );
  it("a failed reread invalidates cached readiness rather than restoring it", () => {
    expect(configurationView({ ...viewInput(), error: true })).toEqual({ state: "unavailable" });
  });
  it.each([undefined, null, {}, [], "connected"])(
    "does not interpret malformed %j as ready",
    (data) => {
      expect(configurationView({ ...viewInput(), data })).toEqual({ state: "unavailable" });
    },
  );
  it.each([
    () => ({ ...snapshot(), actorId: otherId }),
    () => ({ ...snapshot(), workspaceId: otherId }),
    () => ({ ...snapshot(), secret: "QA_SECRET_MUST_NOT_RENDER" }),
    () => ({ ...snapshot(), providers: snapshot().providers.slice(1) }),
    () => ({ ...snapshot(), providers: Array(6).fill(snapshot().providers[0]) }),
    () => ({ ...snapshot(), providers: [...snapshot().providers, snapshot().providers[0]] }),
    () => ({
      ...snapshot(),
      providers: snapshot().providers.map((p) => ({ ...p, status: "connected" })),
    }),
    () => ({
      ...snapshot(),
      providers: snapshot().providers.map((p) => ({ ...p, platform: "youtube" })),
    }),
    () => ({
      ...snapshot(),
      providers: snapshot().providers.map((p) => ({ ...p, missing: ["FAKE_SECRET_VALUE"] })),
    }),
    () => ({
      ...snapshot(),
      providers: snapshot().providers.map((p) => ({ ...p, invalid: ["APP_ORIGIN"] })),
    }),
    () => ({
      ...snapshot(),
      providers: snapshot().providers.map((p) => ({ ...p, callbackUri: "javascript:alert(1)" })),
    }),
    () => ({
      ...snapshot(),
      providers: snapshot().providers.map((p) => ({
        ...p,
        callbackUri: "https://user:QA_SECRET@velt.example.invalid",
      })),
    }),
    () => ({
      ...snapshot(),
      providers: snapshot().providers.map((p) => ({
        ...p,
        callbackUri: "https://velt.example.invalid/app/channels",
      })),
    }),
  ])("rejects foreign, inconsistent or unrecognized readiness: case %#", (makeData) => {
    const result = configurationView({ ...viewInput(), data: makeData() });
    expect(result).toEqual({ state: "unavailable" });
    expect(JSON.stringify(result)).not.toContain("QA_SECRET");
  });
  it.each(["restricted", "checking", "unavailable"] as const)(
    "propagates %s to every connection control without treating supported as configured",
    (state) => {
      expect(providerAvailability({ state }, "google")).toBe(state);
    },
  );
});

describe("explicit authorization intent does not guess a channel identity", () => {
  it("a manual handle is context only, never channelId/externalId or a reconnect target", () => {
    const intent = createAuthorizationIntent(actorId, workspaceId, "google", channel);
    expect(intent).toEqual({
      actorId,
      workspaceId,
      provider: "google",
      platform: "youtube",
      displayName: channel.handle,
      manualProfile: true,
    });
    expect(intent).not.toHaveProperty("channelId");
    expect(intent).not.toHaveProperty("externalId");
  });
  it("an existing provider identity pins the exact record on reconnect", () => {
    expect(
      createAuthorizationIntent(actorId, workspaceId, "google", {
        ...channel,
        external_id: "UC_QA_PROVIDER_ACCOUNT",
        status: "expired",
      }),
    ).toMatchObject({
      channelId: channel.id,
      externalId: "UC_QA_PROVIDER_ACCOUNT",
      manualProfile: false,
    });
  });
  it("a fresh platform authorization carries no manual-profile or channel claims", () => {
    expect(createAuthorizationIntent(actorId, workspaceId, "google")).toEqual({
      actorId,
      workspaceId,
      provider: "google",
      platform: "youtube",
      manualProfile: false,
    });
  });
  it.each(["youtube", "__proto__", "unknown", "google/../facebook"])(
    "does not silently change an unrecognized UI provider %s",
    (provider) => expect(createAuthorizationIntent(actorId, workspaceId, provider)).toBeNull(),
  );
  it.each([
    { ...channel, workspace_id: otherId },
    { ...channel, platform: "facebook" as const },
  ])("rejects a card from another workspace/platform", (value) => {
    expect(createAuthorizationIntent(actorId, workspaceId, "google", value)).toBeNull();
  });
  it("requires an actor and selected workspace before an intent exists", () => {
    expect(createAuthorizationIntent(null, workspaceId, "google")).toBeNull();
    expect(createAuthorizationIntent(actorId, null, "google")).toBeNull();
  });
  it("only permits confirming the exact current intent in a configured manage context", () => {
    const intent = createAuthorizationIntent(actorId, workspaceId, "google");
    expect(canAuthorizeIntent(intent, checked(), actorId, workspaceId, true)).toBe(true);
    expect(canAuthorizeIntent(intent, checked(), otherId, workspaceId, true)).toBe(false);
    expect(canAuthorizeIntent(intent, checked(), actorId, otherId, true)).toBe(false);
    expect(canAuthorizeIntent(intent, checked(), actorId, workspaceId, false)).toBe(false);
    expect(canAuthorizeIntent(null, checked(), actorId, workspaceId, true)).toBe(false);
  });
  it.each([
    { state: "restricted" },
    { state: "checking" },
    { state: "unavailable" },
    { state: "checked", snapshot: snapshot("google") },
  ] satisfies ConfigurationView[])(
    "configuration changes block an already open intent: %j",
    (view) => {
      const intent = createAuthorizationIntent(actorId, workspaceId, "google");
      expect(canAuthorizeIntent(intent, view, actorId, workspaceId, true)).toBe(false);
    },
  );
});

describe("redirects are bounded to the intended provider, never arbitrary response strings", () => {
  it.each([
    ["google", "https://accounts.google.com/o/oauth2/v2/auth?state=QA"],
    ["google_business", "https://accounts.google.com/o/oauth2/v2/auth?state=QA"],
    ["facebook", "https://www.facebook.com/v25.0/dialog/oauth?state=QA"],
    ["instagram", "https://www.facebook.com/v25.0/dialog/oauth?state=QA"],
    ["linkedin", "https://www.linkedin.com/oauth/v2/authorization?state=QA"],
    ["tiktok", "https://www.tiktok.com/v2/auth/authorize/?state=QA"],
  ] as const)("accepts the known %s authorization endpoint", (provider, url) => {
    expect(allowedAuthorizationRedirect(provider, url)).toBe(true);
  });
  it.each([
    undefined,
    null,
    {},
    "",
    "javascript:alert(1)",
    "http://accounts.google.com/o/oauth2/v2/auth?state=QA",
    "https://accounts.google.com.attacker.invalid/o/oauth2/v2/auth?state=QA",
    "https://user:pass@accounts.google.com/o/oauth2/v2/auth?state=QA",
    "https://accounts.google.com:8443/o/oauth2/v2/auth?state=QA",
    "https://accounts.google.com/o/oauth2/v2/auth?state=QA#fragment",
    "https://accounts.google.com/o/oauth2/v2/auth",
    "https://accounts.google.com/o/oauth2/v2/auth?state=",
    "https://accounts.google.com/other?state=QA",
    "https://www.facebook.com/v25.0/dialog/oauth?state=QA",
    "https://attacker.invalid/?state=QA",
    "https://accounts.google.com/o/oauth2/v2/auth?state=" + "x".repeat(20_000),
  ])("rejects an unconfirmed or foreign Google redirect: case %#", (value) => {
    expect(allowedAuthorizationRedirect("google", value)).toBe(false);
  });
});

describe("OAuth return parameters are not connection receipts", () => {
  it.each(["?oauth_connected=google", "?oauth_connected=FAKE", "?oauth_connected="])(
    "returns only a neutral notice for %s",
    (search) => expect(oauthReturnNotice(search)).toEqual({ kind: "returned" }),
  );
  it("does not echo an arbitrary provider error or treat simultaneous success as proof", () => {
    expect(oauthReturnNotice("?oauth_error=QA_SECRET&oauth_connected=google")).toEqual({
      kind: "error",
      error: "connection_failed",
    });
  });
  it.each([
    "provider_denied",
    "account_selection_required",
    "no_eligible_account",
    "provider_unavailable",
    "authorization_used",
  ])("retains only the known error %s", (error) => {
    expect(oauthReturnNotice(`?oauth_error=${error}`)).toEqual({ kind: "error", error });
  });
  it("does nothing on ordinary page navigation", () => {
    expect(oauthReturnNotice("?workspace=example")).toBeNull();
  });
});
