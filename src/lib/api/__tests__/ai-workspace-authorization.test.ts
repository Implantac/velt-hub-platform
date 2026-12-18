import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type Handler = (args: {
  data: unknown;
  context: { userId: string; supabase: unknown };
}) => Promise<unknown>;

const mocks = vi.hoisted(() => ({
  events: [] as string[],
  roleCheck: vi.fn(),
  ai: vi.fn(),
}));

vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    let parse = (value: unknown) => value;
    const builder = {
      middleware: () => builder,
      inputValidator: (fn: typeof parse) => {
        parse = fn;
        return builder;
      },
      handler: (fn: Handler) => async (args: Parameters<Handler>[0]) =>
        fn({ ...args, data: parse(args.data) }),
    };
    return builder;
  },
}));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("@/lib/api/_workspace", () => ({
  requireWorkspaceRole: mocks.roleCheck,
}));
vi.mock("@/lib/api/_ai-gateway.server", () => ({ callAITool: mocks.ai }));

import { runTrustAnalyzer, runBeforeYouBuy } from "@/lib/api/trust-os.functions";
import { validateBusinessIdea, runRealityCheck } from "@/lib/api/decision-os.functions";
import { askCouncil } from "@/lib/api/brain-evolution.functions";

const workspaceId = "10000000-0000-4000-8000-000000000001";
const editorId = "10000000-0000-4000-8000-000000000002";
const viewerId = "10000000-0000-4000-8000-000000000003";

function supabaseFixture() {
  return {
    from(table: string) {
      mocks.events.push(`read:${table}`);
      const query: Record<string, unknown> = {};
      for (const method of ["select", "eq", "order", "limit", "insert", "update"]) {
        query[method] = (..._args: unknown[]) => query;
      }
      query.maybeSingle = async () => ({ data: null, error: null });
      query.single = async () => ({ data: { id: "fixture-row" }, error: null });
      query.then = (resolve: (value: unknown) => unknown) => resolve({ data: [], error: null });
      return query;
    },
  };
}

const inputs: Array<[string, unknown, unknown]> = [
  [
    "Trust Analyzer",
    runTrustAnalyzer,
    {
      workspaceId,
      target_name: "Fornecedor teste",
      target_type: "supplier",
      observations: "Descrição suficientemente longa para análise de risco.",
    },
  ],
  [
    "Before You Buy",
    runBeforeYouBuy,
    {
      workspaceId,
      product_name: "Curso teste",
      seller: "Empresa teste",
      price_brl: 100,
      promise: "Uma promessa suficientemente longa para avaliar antes de comprar.",
    },
  ],
  [
    "Business Validator",
    validateBusinessIdea,
    { workspaceId, idea: "Uma ideia de negócio com contexto suficiente para validação." },
  ],
  [
    "Reality Check",
    runRealityCheck,
    {
      workspaceId,
      change_type: "pivot",
      current_state: "Estado atual suficientemente detalhado para a análise.",
      proposed_change: "Mudança proposta suficientemente detalhada para comparar.",
    },
  ],
  [
    "AI Council",
    askCouncil,
    {
      workspaceId,
      topic: "Validar uma estratégia de aquisição de clientes.",
      advisors: ["marketing"],
    },
  ],
];

function invoke(fn: unknown, data: unknown, userId: string) {
  return (fn as Handler)({ data, context: { userId, supabase: supabaseFixture() } });
}

beforeEach(() => {
  vi.unstubAllEnvs();
  vi.stubEnv("LOVABLE_API_KEY", "test-only-key");
  mocks.events.length = 0;
  mocks.roleCheck.mockReset();
  mocks.ai.mockReset();
  mocks.roleCheck.mockImplementation(async (_supabase, _workspaceId, userId, roles) => {
    mocks.events.push("authorize");
    if (userId !== editorId || !roles.includes("editor")) {
      throw new Error("forbidden");
    }
  });
  mocks.ai.mockImplementation(async (args: { toolName: string }) => {
    mocks.events.push(`ai:${args.toolName}`);
    switch (args.toolName) {
      case "emit_trust_analysis":
        return {
          data: {
            risk_score: 10,
            verdict: "safe",
            trust_signals: ["Sinal positivo"],
            red_flags: [],
            questions_to_ask: ["Pergunta"],
            recommendation: "Siga com verificação.",
            summary: "Resumo suficiente.",
          },
          model: "test-model",
        };
      case "emit_before_you_buy":
        return {
          data: {
            risk_score: 10,
            verdict: "buy",
            value_for_money: 80,
            promise_realism: 80,
            hidden_costs: [],
            comparison_alternatives: [],
            questions_for_seller: ["Pergunta"],
            red_flags: [],
            green_flags: ["Sinal positivo"],
            final_recommendation: "Avalie o contrato.",
            summary: "Resumo suficiente.",
          },
          model: "test-model",
        };
      case "advise":
        return {
          data: {
            summary: "Diagnóstico central.",
            analysis: "Análise objetiva com riscos e tradeoffs.",
            recommendations: ["Ação um", "Ação dois", "Ação três"],
            confidence: 0.8,
          },
          model: "test-model",
        };
      case "validate_idea":
        return {
          data: {
            market_demand_score: 70,
            competition_score: 50,
            complexity_score: 40,
            opportunity_score: 65,
            verdict: "promising",
            strengths: ["Força um", "Força dois"],
            risks: ["Risco um", "Risco dois"],
            next_steps: ["Passo um", "Passo dois", "Passo três"],
            summary: "Resumo suficiente.",
          },
          model: "test-model",
        };
      default:
        return {
          data: {
            caution_level: "yellow",
            indicators_positive: ["Positivo"],
            indicators_warning: ["Alerta"],
            recommendations: ["Ação um", "Ação dois"],
            questions_to_answer: ["Questão um", "Questão dois"],
            summary: "Resumo suficiente.",
          },
          model: "test-model",
        };
    }
  });
});

afterEach(() => vi.unstubAllEnvs());

describe("AI workspace authorization ordering", () => {
  it.each(inputs)("authorizes %s before any model call", async (_name, fn, data) => {
    await invoke(fn, data, editorId);
    expect(mocks.events[0]).toBe("authorize");
    expect(mocks.events.findIndex((event) => event.startsWith("ai:"))).toBeGreaterThan(0);
    expect(mocks.ai).toHaveBeenCalledTimes(1);
  });

  it.each(inputs)("makes zero model calls for a non-editor in %s", async (_name, fn, data) => {
    await expect(invoke(fn, data, viewerId)).rejects.toThrow("forbidden");
    expect(mocks.ai).not.toHaveBeenCalled();
    expect(mocks.events).toEqual(["authorize"]);
  });
});
