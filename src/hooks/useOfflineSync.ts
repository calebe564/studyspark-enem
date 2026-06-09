import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { flushOfflineQueue } from "@/lib/offline-sync-flush";
import { queueCount } from "@/lib/offline-queue";

/**
 * Hook global que sincroniza a fila offline:
 * - Ao montar (se houver pendências e o usuário estiver online)
 * - Quando o navegador dispara `online`
 * - Quando a aba volta a ficar visível
 * - Após qualquer enqueue (evento `offline-queue-changed`)
 */
export function useOfflineSync() {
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
    flushing.current = true;
    try {
      await flushOfflineQueue();
      queryClient.invalidateQueries();
    } finally {
      flushing.current = false;
      await refreshCount();
    }
  };

  useEffect(() => {
    void refreshCount();
    // Tentativa inicial (caso a app abra já com pendências).
    void flush();

    const onOnline = () => {
      setIsOnline(true);
      void flush();
    };
    const onOffline = () => {
      setIsOnline(false);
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

