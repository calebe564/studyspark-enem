import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const CONTEXTS = ["aulas", "redacao", "simulados", "premium", "geral"] as const;
const STEPS = [
  "landing_view",
  "diagnostic_started",
  "diagnostic_completed",
  "premium_block_viewed",
  "checkout_started",
  "checkout_completed",
] as const;

export type FunnelContext = (typeof CONTEXTS)[number];
export type FunnelStepName = (typeof STEPS)[number];

export interface FunnelContextSummary {
  context: FunnelContext;
  counts: Record<FunnelStepName, number>;
  /** Conversion rates de uma etapa para a próxima (0..1). */
  rates: Partial<Record<FunnelStepName, number>>;
  /** Conversion rate global do landing até o checkout_completed (0..1). */
  overall: number;
  /** Total de eventos checkout_failed no período. */
  failures: number;
  /** Failures por motivo (reason). */
  failuresByReason: Record<string, number>;
  /** Taxa de falha vs checkout_started (0..1). */
  failureRate: number;
}

const InputSchema = z
  .object({
    rangeDays: z.number().int().min(1).max(365).optional(),
  })
  .optional();

/**
 * Retorna a contagem por (context, step) e taxas de conversão entre etapas.
 * Apenas admins podem chamar.
 */
export const getFunnelOverview = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => InputSchema.parse(input) ?? {})
  .handler(async ({ data, context }) => {
    const { userId } = context;
    const rangeDays = data?.rangeDays ?? 30;

    // Confere admin
    const { data: isAdmin, error: roleErr } = await supabaseAdmin.rpc("has_role", {
      _user_id: userId,
      _role: "admin",
    });
    if (roleErr || !isAdmin) {
      throw new Response("Forbidden", { status: 403 });
    }

    const since = new Date(Date.now() - rangeDays * 24 * 60 * 60 * 1000).toISOString();

    const { data: rows, error } = await supabaseAdmin
      .from("funnel_events")
      .select("context, step, metadata")
      .gte("created_at", since);

    if (error) throw new Response(error.message, { status: 500 });

    // Inicializa contadores
    const summaries: Record<FunnelContext, FunnelContextSummary> = Object.fromEntries(
      CONTEXTS.map((c) => [
        c,
        {
          context: c,
          counts: Object.fromEntries(STEPS.map((s) => [s, 0])) as Record<FunnelStepName, number>,
          rates: {},
          overall: 0,
          failures: 0,
          failuresByReason: {},
          failureRate: 0,
        },
      ]),
    ) as Record<FunnelContext, FunnelContextSummary>;

    for (const row of rows ?? []) {
      const ctx = (CONTEXTS as readonly string[]).includes(row.context)
        ? (row.context as FunnelContext)
        : "geral";

      if (row.step === "checkout_failed") {
        summaries[ctx].failures += 1;
        const meta = (row.metadata ?? {}) as Record<string, unknown>;
        const reason = typeof meta.reason === "string" ? meta.reason : "unknown";
        summaries[ctx].failuresByReason[reason] =
          (summaries[ctx].failuresByReason[reason] ?? 0) + 1;
        continue;
      }

      const step = (STEPS as readonly string[]).includes(row.step)
        ? (row.step as FunnelStepName)
        : null;
      if (!step) continue;
      summaries[ctx].counts[step] += 1;
    }

    // Calcula rates entre etapas consecutivas + overall + failure rate
    for (const ctx of CONTEXTS) {
      const counts = summaries[ctx].counts;
      for (let i = 1; i < STEPS.length; i++) {
        const prev = counts[STEPS[i - 1]];
        const curr = counts[STEPS[i]];
        summaries[ctx].rates[STEPS[i]] = prev > 0 ? curr / prev : 0;
      }
      const start = counts.landing_view || counts.diagnostic_started;
      const end = counts.checkout_completed;
      summaries[ctx].overall = start > 0 ? end / start : 0;
      summaries[ctx].failureRate =
        counts.checkout_started > 0 ? summaries[ctx].failures / counts.checkout_started : 0;
    }

    return {
      rangeDays,
      since,
      contexts: Object.values(summaries),
      steps: STEPS as unknown as FunnelStepName[],
    };
  });
