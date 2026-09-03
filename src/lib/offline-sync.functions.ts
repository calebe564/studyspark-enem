import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

// Server-controlled XP amounts per source. Clients cannot choose XP values;
// they only declare which kind of activity occurred. This prevents XP
// self-inflation via crafted offline-sync payloads.
const XP_BY_SOURCE = {
  mission: 100,
  streak: 50,
  simulado: 150,
  challenge: 120,
  study: 30,
  cronograma: 40,
  offline: 20,
} as const;
type AllowedXpSource = keyof typeof XP_BY_SOURCE;
const ALLOWED_XP_SOURCES = Object.keys(XP_BY_SOURCE) as readonly AllowedXpSource[];

const OpSchema = z.object({
  client_op_id: z.string().uuid(),
  op_type: z.enum(["xp_event", "task_complete", "task_status", "answer_submit"]),
  payload: z.record(z.string(), z.unknown()),
});

const BatchSchema = z.object({
  ops: z.array(OpSchema).min(1).max(100),
});

export type SyncResult = {
  client_op_id: string;
  ok: boolean;
  reason?: string;
};

/**
 * Aplica em lote as operações pendentes feitas offline.
 * Idempotente: registra cada client_op_id em `offline_sync_log` com
 * conflict-do-nothing. Se já estava aplicado, retorna ok=true sem refazer.
 */
export const syncOfflineQueue = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => BatchSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const results: SyncResult[] = [];

    for (const op of data.ops) {
      try {
        // 1. Tenta gravar no log de idempotência. Conflito = já aplicado.
        const { error: logErr } = await supabase
          .from("offline_sync_log")
          .insert({
            client_op_id: op.client_op_id,
            user_id: userId,
            op_type: op.op_type,
            payload: op.payload as never,
          });

        if (logErr) {
          // Conflict 23505 → já processado antes; sucesso silencioso.
          if (logErr.code === "23505") {
            results.push({ client_op_id: op.client_op_id, ok: true, reason: "duplicate" });
            continue;
          }
          results.push({ client_op_id: op.client_op_id, ok: false, reason: logErr.message });
          continue;
        }

        // 2. Aplica o efeito real conforme o tipo.
        switch (op.op_type) {
          case "xp_event": {
            const payload = op.payload as { source?: string; area?: string; ref?: string; metadata?: unknown };
            const rawSource = String(payload.source ?? "offline");
            const { XP_SOURCES, awardXpChecked } = await import("./xp-award.server");
            if (!(XP_SOURCES as readonly string[]).includes(rawSource)) {
              results.push({ client_op_id: op.client_op_id, ok: false, reason: "invalid_source" });
              continue;
            }
            // Mesma trava do caminho online: referência única + teto diário,
            // então reenviar a fila com novos client_op_id não gera XP extra.
            const awarded = await awardXpChecked({
              userId,
              source: rawSource as (typeof XP_SOURCES)[number],
              area: payload.area ? String(payload.area) : null,
              ref: payload.ref ? String(payload.ref) : null,
              metadata: (payload.metadata as Record<string, unknown>) ?? {},
            });
            if (!awarded.ok) {
              results.push({ client_op_id: op.client_op_id, ok: false, reason: awarded.reason });
              continue;
            }
            break;
          }

          case "task_complete": {
            const payload = op.payload as { task_id?: string; completed_at?: string };
            if (!payload.task_id) break;
            await supabase
              .from("study_tasks")
              .update({
                status: "concluida",
                completed_at: payload.completed_at ?? new Date().toISOString(),
              })
              .eq("id", payload.task_id)
              .eq("user_id", userId);
            break;
          }
          case "task_status": {
            const payload = op.payload as { task_id?: string; status?: string };
            if (!payload.task_id || !payload.status) break;
            await supabase
              .from("study_tasks")
              .update({ status: payload.status })
              .eq("id", payload.task_id)
              .eq("user_id", userId);
            break;
          }
          case "answer_submit": {
            // Hook genérico para futuras integrações de questões.
            // Por ora, apenas registra no log (já feito acima).
            break;
          }
        }

        results.push({ client_op_id: op.client_op_id, ok: true });
      } catch (err) {
        const message = err instanceof Error ? err.message : "unknown";
        results.push({ client_op_id: op.client_op_id, ok: false, reason: message });
      }
    }

    return { results, processed: results.filter((r) => r.ok).length };
  });
