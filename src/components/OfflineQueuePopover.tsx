import { useEffect, useState, useCallback } from "react";
import {
  CloudOff,
  CloudSync,
  RefreshCw,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Clock,
  Zap,
  FileCheck,
  HelpCircle,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  getQueuedOps,
  removeOps,
  queueCount,
  type OfflineOp,
  type OfflineOpType,
} from "@/lib/offline-queue";
import { flushOfflineQueue } from "@/lib/offline-sync-flush";

const OP_LABELS: Record<OfflineOpType, { label: string; icon: typeof Zap }> = {
  xp_event: { label: "XP", icon: Zap },
  task_complete: { label: "Tarefa concluída", icon: CheckCircle2 },
  task_status: { label: "Status da tarefa", icon: FileCheck },
  answer_submit: { label: "Resposta enviada", icon: HelpCircle },
};

function timeAgo(ts: number): string {
  const diff = Date.now() - ts;
  const m = Math.floor(diff / 60000);
  if (m < 1) return "agora";
  if (m < 60) return `${m}min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  const d = Math.floor(h / 24);
  return `${d}d`;
}

type OpStatus = "pending" | "syncing" | "failed";

function getStatus(op: OfflineOp): OpStatus {
  if (op.attempts >= 3) return "failed";
  if (op.attempts > 0) return "failed";
  return "pending";
}

function statusBadge(status: OpStatus) {
  switch (status) {
    case "pending":
      return (
        <Badge className="bg-amber-500/15 text-amber-400 border-0 text-[10px] font-medium">
          <Clock className="w-3 h-3 mr-1" /> Aguardando
        </Badge>
      );
    case "syncing":
      return (
        <Badge className="bg-primary/15 text-primary border-0 text-[10px] font-medium animate-pulse">
          <RefreshCw className="w-3 h-3 mr-1 animate-spin" /> Sincronizando
        </Badge>
      );
    case "failed":
      return (
        <Badge className="bg-destructive/15 text-destructive border-0 text-[10px] font-medium">
          <AlertCircle className="w-3 h-3 mr-1" /> Falhou
        </Badge>
      );
  }
}

export function OfflineQueuePopover() {
  const [items, setItems] = useState<OfflineOp[]>([]);
  const [open, setOpen] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [online, setOnline] = useState(
    typeof navigator === "undefined" ? true : navigator.onLine,
  );

  const refresh = useCallback(async () => {
    const ops = await getQueuedOps();
    setItems(ops.sort((a, b) => b.created_at - a.created_at));
  }, []);

  useEffect(() => {
    void refresh();

    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    const onQueueChange = () => void refresh();

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    window.addEventListener("offline-queue-changed", onQueueChange as EventListener);

    // Polling leve a cada 5s enquanto o popover estiver aberto
    let interval: number | undefined;
    if (open) {
      interval = window.setInterval(() => void refresh(), 5000);
    }

    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("offline-queue-changed", onQueueChange as EventListener);
      if (interval) window.clearInterval(interval);
    };
  }, [refresh, open]);

  const handleSyncNow = async () => {
    if (!online) return;
    setSyncing(true);
    try {
      await flushOfflineQueue();
    } finally {
      setSyncing(false);
      await refresh();
    }
  };

  const handleRemove = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    await removeOps([id]);
    await refresh();
  };

  const pendingCount = items.length;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          className="relative w-9 h-9 rounded-xl border border-border/60 hover:border-primary/40 hover:bg-primary/5 flex items-center justify-center transition-all duration-300"
          aria-label="Fila offline"
        >
          {online ? (
            <CloudSync className={`w-4 h-4 ${pendingCount > 0 ? "text-amber-400" : "text-muted-foreground"}`} />
          ) : (
            <CloudOff className="w-4 h-4 text-muted-foreground" />
          )}
          {pendingCount > 0 && (
            <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-amber-500 text-white text-[10px] font-bold flex items-center justify-center animate-pulse shadow-lg shadow-amber-500/40">
              {pendingCount > 9 ? "9+" : pendingCount}
            </span>
          )}
        </button>
      </PopoverTrigger>

      <PopoverContent align="end" className="w-[400px] p-0 max-h-[520px] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-3 border-b">
          <div className="flex items-center gap-2">
            {online ? (
              <CloudSync className="w-4 h-4 text-primary" />
            ) : (
              <CloudOff className="w-4 h-4 text-muted-foreground" />
            )}
            <span className="font-semibold text-sm">Fila Offline</span>
            {pendingCount > 0 && (
              <Badge className="bg-amber-500/15 text-amber-400 border-0 text-[10px]">
                {pendingCount} pendente{pendingCount > 1 ? "s" : ""}
              </Badge>
            )}
            {!online && (
              <Badge className="bg-destructive/15 text-destructive border-0 text-[10px]">
                Sem internet
              </Badge>
            )}
          </div>
          {pendingCount > 0 && (
            <Button
              variant="ghost"
              size="sm"
              className="h-7 w-7 p-0"
              onClick={handleSyncNow}
              disabled={syncing || !online}
              aria-label="Sincronizar agora"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? "animate-spin" : ""}`} />
            </Button>
          )}
        </div>

        {/* Lista */}
        <div className="flex-1 overflow-y-auto">
          {items.length === 0 ? (
            <div className="text-center py-12 px-4">
              <div className="w-12 h-12 rounded-full bg-muted mx-auto mb-3 flex items-center justify-center">
                <CheckCircle2 className="w-5 h-5 text-muted-foreground" />
              </div>
              <p className="text-sm font-medium">Tudo sincronizado!</p>
              <p className="text-xs text-muted-foreground mt-1">
                {online
                  ? "Nenhuma ação pendente na fila offline."
                  : "Você está offline. Ações novas serão salvas localmente."}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-border/40">
              {items.map((op) => {
                const meta = OP_LABELS[op.op_type];
                const status = getStatus(op);
                const Icon = meta.icon;
                return (
                  <div
                    key={op.client_op_id}
                    className="group flex gap-3 p-3 hover:bg-muted/30 transition-colors"
                  >
                    <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4 text-primary" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-sm font-medium">{meta.label}</span>
                          <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">
                            {op.op_type === "xp_event" &&
                              `+${(op.payload.xp as number) ?? 0} XP — ${(op.payload.source as string) ?? ""}`}
                            {op.op_type === "task_complete" &&
                              `ID: ${(op.payload.task_id as string) ?? ""}`}
                            {op.op_type === "task_status" &&
                              `ID: ${(op.payload.task_id as string) ?? ""}`}
                            {op.op_type === "answer_submit" &&
                              `Questão: ${(op.payload.question_id as string) ?? ""}`}
                          </p>
                        </div>
                        <div className="shrink-0">{statusBadge(status)}</div>
                      </div>
                      <div className="flex items-center justify-between mt-1.5">
                        <span className="text-[10px] text-muted-foreground">
                          {timeAgo(op.created_at)} · {op.attempts > 0 ? `${op.attempts} tentativa${op.attempts > 1 ? "s" : ""}` : "nunca tentado"}
                        </span>
                        <button
                          onClick={(e) => handleRemove(e, op.client_op_id)}
                          className="opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-destructive"
                          aria-label="Remover da fila"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-2 border-t bg-muted/30 flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            className="flex-1 text-xs"
            onClick={handleSyncNow}
            disabled={syncing || !online || pendingCount === 0}
          >
            <RefreshCw className={`w-3 h-3 mr-1.5 ${syncing ? "animate-spin" : ""}`} />
            {syncing ? "Sincronizando…" : "Sincronizar agora"}
          </Button>
          {items.length > 0 && (
            <Button
              variant="ghost"
              size="sm"
              className="text-xs text-muted-foreground hover:text-destructive"
              onClick={async () => {
                await removeOps(items.map((i) => i.client_op_id));
                await refresh();
              }}
            >
              <X className="w-3 h-3 mr-1.5" /> Limpar tudo
            </Button>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
