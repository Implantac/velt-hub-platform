import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { AI_GATEWAY_MAX_RESPONSE_BYTES, callAITool } from "@/lib/api/_ai-gateway.server";

const quota = vi.hoisted(() => ({ rpc: vi.fn() }));
const workspaceId = "10000000-0000-4000-8000-000000000001";
const userId = "10000000-0000-4000-8000-000000000002";
const usage = {
  supabase: { rpc: quota.rpc } as never,
  workspaceId,
  userId,
};
const outputSchema = z.object({ answer: z.string().min(1) }).strict();
const args = {
  system: "Test system",
  user: "Test user",
  toolName: "test_answer",
  toolDescription: "Test output",
  parameters: { type: "object", required: ["answer"] },
  outputSchema,
  usage,
};

function responseFor(value: unknown): Response {
  return new Response(
    JSON.stringify({
      choices: [{ message: { tool_calls: [{ function: { arguments: JSON.stringify(value) } }] } }],
    }),
    { status: 200, headers: { "content-type": "application/json" } },
  );
}

beforeEach(() => {
  vi.stubEnv("LOVABLE_API_KEY", "test-only-key");
  quota.rpc.mockReset();
  quota.rpc.mockResolvedValue({ data: { allowed: true }, error: null });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("callAITool security and contracts", () => {
  it("reserves shared quota before calling the provider and validates the output", async () => {
    const events: string[] = [];
    quota.rpc.mockImplementation(async () => {
      events.push("quota");
      return { data: { allowed: true }, error: null };
    });
    const fetchMock = vi.fn(async (_input: string | URL | Request, _init?: RequestInit) => {
      events.push("provider");
      return responseFor({ answer: "valid" });
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await callAITool(args);

    expect(events).toEqual(["quota", "provider"]);
    expect(result).toEqual({ data: { answer: "valid" }, model: "google/gemini-3-flash-preview" });
    const sent = JSON.parse(fetchMock.mock.calls[0][1]?.body as string);
    expect(sent.max_tokens).toBeGreaterThan(0);
    expect(fetchMock.mock.calls[0][1]?.signal).toBeInstanceOf(AbortSignal);
    expect(quota.rpc).toHaveBeenCalledWith("consume_workspace_ai_quota", {
      _workspace_id: workspaceId,
    });
  });

  it("never calls the provider when the shared quota denies the request", async () => {
    quota.rpc.mockResolvedValue({
      data: {
        allowed: false,
        scope: "user_hour",
        retry_at: new Date(Date.now() + 60_000).toISOString(),
      },
      error: null,
    });
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expect(callAITool(args)).rejects.toThrow(/limite compartilhado/i);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("fails closed when the quota RPC errors or returns an unknown contract", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    quota.rpc.mockResolvedValueOnce({ data: null, error: { message: "missing migration" } });
    await expect(callAITool(args)).rejects.toThrow(/cota compartilhada.*chamada não foi enviada/i);
    quota.rpc.mockResolvedValueOnce({ data: { allowed: "yes" }, error: null });
    await expect(callAITool(args)).rejects.toThrow(/confirmar a cota/i);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects a structurally wrong model result before returning it", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => responseFor({ answer: 42 })),
    );
    await expect(callAITool(args)).rejects.toThrow(/contrato esperado/i);
  });

  it("rejects malformed JSON in the tool arguments", async () => {
    const body = JSON.stringify({
      choices: [{ message: { tool_calls: [{ function: { arguments: "{broken" } }] } }],
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(body, { status: 200 })),
    );
    await expect(callAITool(args)).rejects.toThrow(/argumentos estruturados inválidos/i);
  });

  it("bounds the response body even without Content-Length", async () => {
    const oversized = "x".repeat(AI_GATEWAY_MAX_RESPONSE_BYTES + 32_000);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(oversized, { status: 200 })),
    );
    await expect(callAITool(args)).rejects.toThrow(/excedeu o limite/i);
  });

  it("has an explicit deadline for the provider request", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        (_url: string | URL | Request, init?: RequestInit) =>
          new Promise<Response>((_resolve, reject) => {
            init?.signal?.addEventListener(
              "abort",
              () => reject(new DOMException("aborted", "AbortError")),
              {
                once: true,
              },
            );
          }),
      ),
    );
    await expect(callAITool({ ...args, timeoutMs: 5 })).rejects.toThrow(/tempo limite/i);
  });

  it("rejects oversized prompts before reserving quota", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    await expect(callAITool({ ...args, user: "x".repeat(100_000) })).rejects.toThrow(
      /excede o limite/i,
    );
    expect(quota.rpc).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
