import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OAuthConfigurationSnapshotSchema } from "@/lib/oauth/configuration";

type Handler = (input: {
  data: unknown;
  context: { userId: string; supabase: unknown };
}) => Promise<unknown>;
const mocks = vi.hoisted(() => ({
  auth: { kind: "required-supabase-auth" },
  request: vi.fn(),
  cookie: vi.fn(),
  provider: vi.fn(),
  authUrl: vi.fn(),
  sign: vi.fn(),
  fetch: vi.fn(),
}));
vi.mock("@tanstack/react-start", () => ({
  createServerFn: ({ method }: { method: string }) => {
    let parse = (data: unknown) => data;
    let middleware: unknown[] = [];
    const builder = {
      middleware: (value: unknown[]) => {
        middleware = value;
        return builder;
      },
      inputValidator: (fn: typeof parse) => {
        parse = fn;
        return builder;
      },
      handler: (fn: Handler) =>
        Object.assign(
          (input: Parameters<Handler>[0]) => fn({ ...input, data: parse(input.data) }),
          { method, middleware },
        ),
    };
    return builder;
  },
}));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: mocks.auth }));
vi.mock("@tanstack/react-start/server", () => ({
  getRequest: mocks.request,
  setCookie: mocks.cookie,
}));
vi.mock("@/lib/oauth/providers.server", () => ({
  getProvider: mocks.provider,
  listProviders: () => ["google"],
}));
vi.mock("@/lib/oauth/state.server", async (original) => {
  const actual = await original<typeof import("@/lib/oauth/state.server")>();
  mocks.sign.mockImplementation(actual.signState);
  return { ...actual, signState: mocks.sign };
});
import { getOAuthConfiguration, startOAuthConnect } from "../oauth.functions";

const workspaceId = "30000000-0000-4000-8000-000000000001";
const userId = "30000000-0000-4000-8000-000000000002";
const attemptId = "30000000-0000-4000-8000-000000000003";
function fixture(role: string | null = "owner", error: unknown = null) {
  const queries: {
    select: ReturnType<typeof vi.fn>;
    eq: ReturnType<typeof vi.fn>;
    maybeSingle: ReturnType<typeof vi.fn>;
  }[] = [];
  const from = vi.fn((table: string) => {
    if (table !== "workspace_members") throw new Error("Unexpected table access in preflight");
    const query = { select: vi.fn(), eq: vi.fn(), maybeSingle: vi.fn() };
    query.select.mockReturnValue(query);
    query.eq.mockReturnValue(query);
    query.maybeSingle.mockResolvedValue({ data: role === null ? null : { role }, error });
    queries.push(query);
    return query;
  });
  const rpc = vi.fn().mockResolvedValue({ data: attemptId, error: null });
  return { from, rpc, queries, context: { userId, supabase: { from, rpc } } };
}
const invoke = async (fn: unknown, data: unknown, f = fixture()) =>
  (fn as Handler)({ data, context: f.context });
beforeEach(() => {
  vi.clearAllMocks();
  const env = {
    NODE_ENV: "production",
    APP_ORIGIN: "https://velt.example.invalid",
    OAUTH_TOKEN_ENC_KEY: Buffer.alloc(32, 4).toString("base64"),
    SUPABASE_SERVICE_ROLE_KEY: "QA_SERVER_SECRET_NEVER_ECHO",
    GOOGLE_CLIENT_ID: "QA_GOOGLE_CLIENT_NEVER_ECHO",
    GOOGLE_CLIENT_SECRET: "QA_GOOGLE_SECRET_NEVER_ECHO",
    META_APP_ID: "QA_META_CLIENT_NEVER_ECHO",
    META_APP_SECRET: "QA_META_SECRET_NEVER_ECHO",
    LINKEDIN_CLIENT_ID: "QA_LINKEDIN_CLIENT_NEVER_ECHO",
    LINKEDIN_CLIENT_SECRET: "QA_LINKEDIN_SECRET_NEVER_ECHO",
    TIKTOK_CLIENT_KEY: "QA_TIKTOK_CLIENT_NEVER_ECHO",
    TIKTOK_CLIENT_SECRET: "QA_TIKTOK_SECRET_NEVER_ECHO",
  };
  Object.entries(env).forEach(([name, value]) => vi.stubEnv(name, value));
  vi.stubGlobal("fetch", mocks.fetch);
  mocks.fetch.mockRejectedValue(new Error("No remote request allowed in configuration tests"));
  mocks.request.mockReturnValue(
    new Request("https://ignored-request-host.invalid/app/channels", {
      headers: { "x-forwarded-host": "attacker.invalid", "x-forwarded-proto": "http" },
    }),
  );
  mocks.authUrl.mockImplementation(
    ({ state, redirectUri }: { state: string; redirectUri: string }) =>
      `https://accounts.google.com/o/oauth2/v2/auth?state=${encodeURIComponent(state)}&redirect_uri=${encodeURIComponent(redirectUri)}`,
  );
  mocks.provider.mockReturnValue({ platform: "youtube", authUrl: mocks.authUrl });
});
afterEach(() => {
  expect(mocks.fetch).not.toHaveBeenCalled();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("read-only administrator OAuth configuration endpoint", () => {
  it("retains Auth middleware and GET transport rather than a public settings endpoint", () => {
    expect(Object.assign({}, getOAuthConfiguration)).toMatchObject({
      method: "GET",
      middleware: [mocks.auth],
    });
    expect(Object.assign({}, startOAuthConnect)).toMatchObject({
      method: "POST",
      middleware: [mocks.auth],
    });
  });
  it.each(["owner", "admin"])(
    "allows %s only after checking membership in the requested workspace",
    async (role) => {
      const f = fixture(role);
      const result = await invoke(getOAuthConfiguration, { workspaceId }, f);
      expect(OAuthConfigurationSnapshotSchema.parse(result)).toMatchObject({
        actorId: userId,
        workspaceId,
      });
      expect(f.from).toHaveBeenCalledTimes(1);
      expect(f.from).toHaveBeenCalledWith("workspace_members");
      expect(f.queries[0].eq).toHaveBeenCalledWith("workspace_id", workspaceId);
      expect(f.queries[0].eq).toHaveBeenCalledWith("user_id", userId);
      expect(f.rpc).not.toHaveBeenCalled();
      expect(mocks.provider).not.toHaveBeenCalled();
      expect(mocks.authUrl).not.toHaveBeenCalled();
      expect(mocks.sign).not.toHaveBeenCalled();
      expect(mocks.cookie).not.toHaveBeenCalled();
      expect(JSON.stringify(result)).not.toContain("NEVER_ECHO");
      expect(JSON.stringify(result)).not.toContain("attacker.invalid");
    },
  );
  it.each([null, "editor", "viewer", "unknown", "OWNER"])(
    "denies %s before reading configuration or signing state",
    async (role) => {
      const f = fixture(role);
      await expect(invoke(getOAuthConfiguration, { workspaceId }, f)).rejects.toThrow("forbidden");
      expect(mocks.request).not.toHaveBeenCalled();
      expect(f.rpc).not.toHaveBeenCalled();
      expect(mocks.sign).not.toHaveBeenCalled();
      expect(mocks.cookie).not.toHaveBeenCalled();
    },
  );
  it("a membership read failure does not disclose or return environment readiness", async () => {
    const f = fixture("owner", { message: "membership unavailable" });
    await expect(invoke(getOAuthConfiguration, { workspaceId }, f)).rejects.toThrow();
    expect(mocks.request).not.toHaveBeenCalled();
    expect(f.rpc).not.toHaveBeenCalled();
  });
  it.each([
    {},
    { workspaceId: "invalid" },
    { workspaceId, actorId: userId },
    { workspaceId, requestUrl: "https://attacker.invalid" },
    { workspaceId, provider: "google" },
  ])("rejects invalid/client-overridden diagnostic input before querying: %j", async (data) => {
    const f = fixture();
    await expect(invoke(getOAuthConfiguration, data, f)).rejects.toThrow();
    expect(f.from).not.toHaveBeenCalled();
    expect(mocks.request).not.toHaveBeenCalled();
  });
  it("lists missing names, never secret values, and does not fake provider availability", async () => {
    vi.stubEnv("GOOGLE_CLIENT_SECRET", "");
    const result = OAuthConfigurationSnapshotSchema.parse(
      await invoke(getOAuthConfiguration, { workspaceId }),
    );
    expect(result.providers.find((p) => p.provider === "google")).toMatchObject({
      status: "incomplete",
      missing: ["GOOGLE_CLIENT_SECRET"],
      callbackUri: "https://velt.example.invalid/api/public/oauth/callback/google",
    });
    expect(result.providers.find((p) => p.provider === "google_business")?.status).toBe(
      "incomplete",
    );
    expect(JSON.stringify(result)).not.toContain("NEVER_ECHO");
    expect(JSON.stringify(result)).not.toContain('"connected"');
    expect(mocks.authUrl).not.toHaveBeenCalled();
    expect(mocks.cookie).not.toHaveBeenCalled();
  });
});

describe("actual OAuth start independently rechecks server configuration", () => {
  it.each([
    ["GOOGLE_CLIENT_ID", ""],
    ["GOOGLE_CLIENT_SECRET", ""],
    ["GOOGLE_CLIENT_SECRET", " QA_SECRET_NEVER_ECHO "],
    ["OAUTH_TOKEN_ENC_KEY", "invalid-key-QA_NEVER_ECHO"],
    ["SUPABASE_SERVICE_ROLE_KEY", ""],
    ["APP_ORIGIN", ""],
    ["APP_ORIGIN", "https://user:QA_PASSWORD@velt.example.invalid"],
  ])("fails closed for %s before state/authUrl/database/cookie: case %#", async (name, value) => {
    vi.stubEnv(name, value);
    const f = fixture();
    await expect(invoke(startOAuthConnect, { workspaceId, provider: "google" }, f)).rejects.toThrow(
      name,
    );
    expect(mocks.sign).not.toHaveBeenCalled();
    expect(mocks.authUrl).not.toHaveBeenCalled();
    expect(f.rpc).not.toHaveBeenCalled();
    expect(mocks.cookie).not.toHaveBeenCalled();
  });
  it("a complete local configuration still requires a registered attempt before returning a redirect", async () => {
    const f = fixture();
    const result = (await invoke(startOAuthConnect, { workspaceId, provider: "google" }, f)) as {
      url: string;
    };
    expect(new URL(result.url).origin).toBe("https://accounts.google.com");
    expect(f.rpc).toHaveBeenCalledWith(
      "register_oauth_authorization",
      expect.objectContaining({
        _workspace_id: workspaceId,
        _provider: "google",
        _platform: "youtube",
        _channel_id: null,
        _redirect_uri: "https://velt.example.invalid/api/public/oauth/callback/google",
      }),
    );
    expect(mocks.cookie).toHaveBeenCalledTimes(1);
    expect(mocks.cookie.mock.invocationCallOrder[0]).toBeGreaterThan(
      f.rpc.mock.invocationCallOrder[0],
    );
    expect(result).not.toHaveProperty("connected");
  });
  it.each(["editor", "viewer", null])(
    "does not inspect configuration or create an attempt for %s",
    async (role) => {
      const f = fixture(role);
      await expect(
        invoke(startOAuthConnect, { workspaceId, provider: "google" }, f),
      ).rejects.toThrow("forbidden");
      expect(mocks.request).not.toHaveBeenCalled();
      expect(mocks.provider).not.toHaveBeenCalled();
      expect(mocks.sign).not.toHaveBeenCalled();
      expect(f.rpc).not.toHaveBeenCalled();
    },
  );
});
