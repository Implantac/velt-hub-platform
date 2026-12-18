/**
 * VELT — Lovable AI Gateway helper (server-only).
 * All calls reserve the shared Supabase quota first, are deadline-bounded,
 * and validate the provider's structured output at runtime before returning it.
 */
import { z } from "zod";
import type { AIUsageContext } from "./_ai-quota.server";
import { reserveAIUsage } from "./_ai-quota.server";

const LOVABLE_URL = "https://ai.gateway.lovable.dev/v1/chat/completions";
export const DEFAULT_AI_MODEL = "google/gemini-3-flash-preview";
export const AI_GATEWAY_DEFAULT_TIMEOUT_MS = 25_000;
export const AI_GATEWAY_MAX_REQUEST_BYTES = 96_000;
export const AI_GATEWAY_MAX_RESPONSE_BYTES = 128_000;
const MAX_OUTPUT_TOKENS = 3_072;

export interface CallAIToolArgs<T> {
  system: string;
  user: string;
  toolName: string;
  toolDescription: string;
  parameters: Record<string, unknown>;
  /** Runtime contract for the untrusted JSON returned by the provider. */
  outputSchema: z.ZodType<T>;
  /** Authenticated identity and workspace used by the atomic distributed quota. */
  usage: AIUsageContext;
  /** Override default model (`google/gemini-3-flash-preview`). */
  model?: string;
  /** Absolute wall-clock budget for the provider request and response body. */
  timeoutMs?: number;
}

export interface CallAIToolResult<T> {
  data: T;
  model: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

async function readBoundedText(response: Response, maxBytes: number): Promise<string> {
  if (!response.body) throw new Error("Resposta da IA sem corpo.");
  const contentLength = Number(response.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > maxBytes) {
    await response.body.cancel().catch(() => undefined);
    throw new Error("Resposta da IA excedeu o limite permitido.");
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => undefined);
        throw new Error("Resposta da IA excedeu o limite permitido.");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
}

/**
 * Calls the AI provider only after the shared quota has been reserved. Provider
 * bodies and parse errors are deliberately not reflected into application logs
 * or client-visible errors because they may contain user prompts or metadata.
 */
export async function callAITool<T>(args: CallAIToolArgs<T>): Promise<CallAIToolResult<T>> {
  const apiKey = process.env.LOVABLE_API_KEY;
  if (!apiKey) {
    throw new Error("LOVABLE_API_KEY ausente. Configure em Settings → Workspace.");
  }

  const model = args.model ?? DEFAULT_AI_MODEL;
  const body = {
    model,
    max_tokens: MAX_OUTPUT_TOKENS,
    messages: [
      { role: "system", content: args.system },
      { role: "user", content: args.user },
    ],
    tools: [
      {
        type: "function",
        function: {
          name: args.toolName,
          description: args.toolDescription,
          parameters: args.parameters,
        },
      },
    ],
    tool_choice: { type: "function", function: { name: args.toolName } },
  };
  const serializedBody = JSON.stringify(body);
  if (new TextEncoder().encode(serializedBody).byteLength > AI_GATEWAY_MAX_REQUEST_BYTES) {
    throw new Error("O contexto enviado à IA excede o limite permitido.");
  }

  const timeoutMs = args.timeoutMs ?? AI_GATEWAY_DEFAULT_TIMEOUT_MS;
  if (!Number.isInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 120_000) {
    throw new Error("Orçamento de tempo da IA inválido.");
  }

  // A DB/network failure or denied quota is fail-closed; no provider request is made.
  await reserveAIUsage(args.usage);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    let response: Response;
    try {
      response = await fetch(LOVABLE_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: serializedBody,
        signal: controller.signal,
      });
    } catch {
      if (controller.signal.aborted) {
        throw new Error("A chamada à IA excedeu o tempo limite configurado.");
      }
      throw new Error("Não foi possível conectar ao provedor de IA.");
    }

    if (!response.ok) {
      await response.body?.cancel().catch(() => undefined);
      if (response.status === 429) {
        throw new Error("Limite de requisições da IA excedido. Tente novamente em instantes.");
      }
      if (response.status === 402) {
        throw new Error("Créditos da IA esgotados. Adicione em Settings → Workspace → Usage.");
      }
      throw new Error(`Falha na IA Gateway (${response.status}).`);
    }

    let envelope: unknown;
    try {
      envelope = JSON.parse(await readBoundedText(response, AI_GATEWAY_MAX_RESPONSE_BYTES));
    } catch (error) {
      if (error instanceof Error && error.message.includes("excedeu o limite")) throw error;
      if (controller.signal.aborted) {
        throw new Error("A resposta da IA excedeu o tempo limite configurado.");
      }
      throw new Error("Resposta JSON inválida do provedor de IA.");
    }

    const choices = isRecord(envelope) ? envelope.choices : null;
    const message =
      Array.isArray(choices) && choices.length > 0 && isRecord(choices[0])
        ? choices[0].message
        : null;
    const toolCalls = isRecord(message) ? message.tool_calls : null;
    const firstToolCall = Array.isArray(toolCalls) && toolCalls.length > 0 ? toolCalls[0] : null;
    const fn = isRecord(firstToolCall) ? firstToolCall.function : null;
    const callArgs = isRecord(fn) ? fn.arguments : null;
    if (typeof callArgs !== "string") {
      throw new Error("Resposta da IA sem tool call estruturado.");
    }

    let untrustedOutput: unknown;
    try {
      untrustedOutput = JSON.parse(callArgs);
    } catch {
      throw new Error("A IA retornou argumentos estruturados inválidos.");
    }
    const validated = args.outputSchema.safeParse(untrustedOutput);
    if (!validated.success) {
      throw new Error("A resposta da IA não corresponde ao contrato esperado.");
    }

    return { data: validated.data, model };
  } finally {
    clearTimeout(timeout);
  }
}
