import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { syncOfflineQueue } from "@/lib/offline-sync.functions";
import {
  getQueuedOps,
  removeOps,
  incrementAttempts,
  queueCount,
} from "@/lib/offline-queue";
import { supabase } from "@/integrations/supabase/client";

const MAX_ATTEMPTS = 6;

/**
 * Hook global que sincroniza a fila offline:
 * - Ao montar (se houver pendências e o usuário estiver online)
 * - Quando o navegador dispara `online`
 * - Quando a aba volta a ficar visível
 * - Após qualquer enqueue (evento `offline-queue-changed`)
 */
export function useOfflineSync() {
  const sync = useServerFn(syncOfflineQueue);
  const queryClient = useQueryClient();
  const [pending, setPending] = useState(0);
  const [isOnline, setIsOnline] = useState(
    typeof navigator === "undefined" ? true : navigator.onLine,
  );
  const flushing = useRef(false);

  const refreshCount = async () => setPending(await queueCount());

  const flush = async () => {
    if (flushing.current) return;
    if (typeof navigator !== "undefined" && !navigator.onLine) return;

    // Não tenta sincronizar sem sessão (RLS bloquearia tudo).
    const { data: sess } = await supabase.auth.getSession();
    if (!sess.session) return;

    flushing.current = true;
    try {
      const ops = await getQueuedOps();
      if (ops.length === 0) return;

      // Lotes de 50 para evitar payloads grandes.
      const batches: typeof ops[] = [];
      for (let i = 0; i < ops.length; i += 50) batches.push(ops.slice(i, i + 50));

      let synced = 0;
      let failed = 0;

      for (const batch of batches) {
        try {
          const res = await sync({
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
            // Descarta ops que falharam demais (provavelmente corrompidas).
            const opsAfter = await getQueuedOps();
            const dead = opsAfter
              .filter((o) => o.attempts >= MAX_ATTEMPTS)
              .map((o) => o.client_op_id);
            if (dead.length > 0) await removeOps(dead);
          }

          synced += okIds.length;
          failed += failIds.length;
        } catch (err) {
          // Falha de rede no meio do flush — tenta novamente depois.
          await incrementAttempts(batch.map((o) => o.client_op_id));
          console.warn("[offline-sync] batch falhou", err);
          break;
        }
      }

      await refreshCount();

      if (synced > 0) {
        toast.success(
          synced === 1
            ? "1 ação sincronizada"
            : `${synced} ações sincronizadas`,
          { description: failed > 0 ? `${failed} falharam e serão tentadas de novo.` : undefined },
        );
        // Invalida queries que provavelmente mudaram (progresso, tasks).
        queryClient.invalidateQueries();
      }
    } finally {
      flushing.current = false;
    }
  };

  useEffect(() => {
    void refreshCount();
    // Tentativa inicial (caso a app abra já com pendências).
    void flush();

    const onOnline = () => {
      setIsOnline(true);
      toast.info("Você voltou a ficar online. Sincronizando…", { duration: 2000 });
      void flush();
    };
    const onOffline = () => {
      setIsOnline(false);
      toast.warning("Você está offline. Suas ações serão salvas e enviadas depois.", {
        duration: 3000,
      });
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") void flush();
    };
    const onQueueChange = () => {
      void refreshCount();
      void flush();
    };

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("offline-queue-changed", onQueueChange as EventListener);

    // Retry periódico (a cada 60s) enquanto houver fila.
    const interval = window.setInterval(() => {
      if (navigator.onLine) void flush();
    }, 60_000);

    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("offline-queue-changed", onQueueChange as EventListener);
      window.clearInterval(interval);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { pending, isOnline };
}
