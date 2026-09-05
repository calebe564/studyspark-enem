/**
 * Wrappers resilientes a offline: tentam o server fn; se cair a rede
 * (ou o navegador já estiver offline), enfileiram para sincronizar depois.
 */
import { toast } from "sonner";
import { enqueueOfflineAction } from "./offline-queue";

function isOnline(): boolean {
  return typeof navigator === "undefined" ? true : navigator.onLine;
}

function isNetworkError(err: unknown): boolean {
  if (!err) return false;
  const msg = err instanceof Error ? err.message : String(err);
  return /network|failed to fetch|load failed|timeout|offline/i.test(msg);
}

interface AwardXpInput {
  source: string;
  xp: number;
  /** Referência do evento real concluído (dedupe no servidor). */
  ref?: string;
  area?: string | null;
  metadata?: Record<string, unknown>;
}

export async function awardXpResilient(
  serverCall: (input: { data: AwardXpInput }) => Promise<unknown>,
  input: AwardXpInput,
): Promise<{ queued: boolean; saved: boolean; reason?: string }> {
  if (!isOnline()) {
    await enqueueOfflineAction("xp_event", { ...input });
    toast.info("XP salvo offline - sincronizo quando voltar a internet.", { duration: 2500 });
    return { queued: true, saved: true };
  }
  try {
    // O servidor pode recusar (evento já premiado ou teto diário atingido).
    // Devolvemos esse resultado para a UI não exibir XP que não foi salvo.
    const res = (await serverCall({ data: input })) as
      | { ok?: boolean; reason?: string }
      | undefined;
    if (res && res.ok === false) {
      return { queued: false, saved: false, reason: res.reason };
    }
    return { queued: false, saved: true };
  } catch (err) {
    if (isNetworkError(err)) {
      await enqueueOfflineAction("xp_event", { ...input });
      toast.info("Sem internet - XP salvo e será enviado depois.", { duration: 2500 });
      return { queued: true, saved: true };
    }
    throw err;
  }
}

export async function completeTaskResilient(
  serverCall: (input: { data: { id: string } }) => Promise<unknown>,
  taskId: string,
): Promise<{ queued: boolean; result?: unknown }> {
  if (!isOnline()) {
    await enqueueOfflineAction("task_complete", {
      task_id: taskId,
      completed_at: new Date().toISOString(),
    });
    toast.info("Tarefa marcada offline - sincronizo depois.", { duration: 2500 });
    return { queued: true };
  }
  try {
    const result = await serverCall({ data: { id: taskId } });
    return { queued: false, result };
  } catch (err) {
    if (isNetworkError(err)) {
      await enqueueOfflineAction("task_complete", {
        task_id: taskId,
        completed_at: new Date().toISOString(),
      });
      toast.info("Sem internet - tarefa salva e será enviada depois.", { duration: 2500 });
      return { queued: true };
    }
    throw err;
  }
}
