/**
 * Flush standalone da fila offline - pode ser chamado de qualquer lugar
 * (hooks, event handlers, modais) sem depender do ciclo de vida do React.
 */
import { toast } from "sonner";
import { syncOfflineQueue } from "@/lib/offline-sync.functions";
import {
  getQueuedOps,
  removeOps,
  incrementAttempts,
} from "@/lib/offline-queue";
import { supabase } from "@/integrations/supabase/client";

const MAX_ATTEMPTS = 6;

let flushing = false;

export interface FlushResult {
  synced: number;
  failed: number;
  discarded: number;
}

export async function flushOfflineQueue(): Promise<FlushResult> {
  if (flushing) return { synced: 0, failed: 0, discarded: 0 };
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    return { synced: 0, failed: 0, discarded: 0 };
  }

  const { data: sess } = await supabase.auth.getSession();
  if (!sess.session) return { synced: 0, failed: 0, discarded: 0 };

  flushing = true;
  let synced = 0;
  let failed = 0;
  let discarded = 0;

  try {
    const ops = await getQueuedOps();
    if (ops.length === 0) return { synced: 0, failed: 0, discarded: 0 };

    const batches: typeof ops[] = [];
    for (let i = 0; i < ops.length; i += 50) batches.push(ops.slice(i, i + 50));

    for (const batch of batches) {
      try {
        const res = await syncOfflineQueue({
          data: {
            ops: batch.map((o) => ({
              client_op_id: o.client_op_id,
              op_type: o.op_type,
              payload: o.payload,
            })),
          },
        });

        const okIds = res.results.filter((r) => r.ok).map((r) => r.client_op_id);
        const failIds = res.results.filter((r) => !r.ok).map((r) => r.client_op_id);

        if (okIds.length > 0) await removeOps(okIds);
        if (failIds.length > 0) {
          await incrementAttempts(failIds);
          const opsAfter = await getQueuedOps();
          const dead = opsAfter
            .filter((o) => o.attempts >= MAX_ATTEMPTS)
            .map((o) => o.client_op_id);
          if (dead.length > 0) {
            await removeOps(dead);
            discarded += dead.length;
          }
        }

        synced += okIds.length;
        failed += failIds.length;
      } catch (err) {
        await incrementAttempts(batch.map((o) => o.client_op_id));
        console.warn("[offline-sync] batch falhou", err);
        break;
      }
    }

    if (synced > 0) {
      toast.success(
        synced === 1 ? "1 ação sincronizada" : `${synced} ações sincronizadas`,
        {
          description:
            failed > 0
              ? `${failed} falharam e serão tentadas de novo.`
              : discarded > 0
                ? `${discarded} descartadas após várias tentativas.`
                : undefined,
        },
      );
    }
  } finally {
    flushing = false;
  }

  return { synced, failed, discarded };
}
