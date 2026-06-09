import { useEffect, useState, useCallback } from "react";
import { Link } from "@tanstack/react-router";
import { Bell, Check, Trash2, Settings, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Popover, PopoverContent, PopoverTrigger,
} from "@/components/ui/popover";
import { useServerFn } from "@tanstack/react-start";
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  clearAllNotifications,
  deleteNotification,
  type DbNotification,
} from "@/lib/notifications.functions";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "agora";
  if (m < 60) return `${m}min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  const d = Math.floor(h / 24);
  return `${d}d`;
}

const PRIORITY_RING: Record<DbNotification["priority"], string> = {
  urgent: "ring-2 ring-destructive/40",
  high: "ring-1 ring-primary/40",
  normal: "",
  low: "opacity-90",
};

export function NotificationBell() {
  const [items, setItems] = useState<DbNotification[]>([]);
  const [open, setOpen] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);

  const fetchList = useServerFn(listNotifications);
  const markAll = useServerFn(markAllNotificationsRead);
  const markOne = useServerFn(markNotificationRead);
  const clearAllFn = useServerFn(clearAllNotifications);
  const deleteOne = useServerFn(deleteNotification);

  const refresh = useCallback(async () => {
    try {
      const r = await fetchList();
      setItems((r?.items ?? []) as DbNotification[]);
    } catch { /* noop */ }
  }, [fetchList]);

  useEffect(() => {
    let mounted = true;
    supabase.auth.getUser().then(({ data }) => {
      if (!mounted) return;
      setUserId(data.user?.id ?? null);
      if (data.user) refresh();
    });
    return () => { mounted = false; };
  }, [refresh]);

  // Realtime subscription
  useEffect(() => {
    if (!userId) return;
    const channel = supabase
      .channel(`notifications:${userId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` },
        (payload) => {
          const n = payload.new as DbNotification;
          setItems((prev) => [n, ...prev].slice(0, 50));
          // toast preview for high/urgent
          if (n.priority === "high" || n.priority === "urgent") {
            toast(n.title, { description: n.body, icon: n.icon ?? "🔔" });
          }
        }
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` },
        (payload) => {
          const n = payload.new as DbNotification;
          setItems((prev) => prev.map((x) => (x.id === n.id ? n : x)));
        }
      )
      .on(
        "postgres_changes",
        { event: "DELETE", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` },
        (payload) => {
          const old = payload.old as { id: string };
          setItems((prev) => prev.filter((x) => x.id !== old.id));
        }
      )
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [userId]);

  const unread = items.filter((i) => !i.read).length;

  const handleOpen = async (v: boolean) => {
    setOpen(v);
    if (!v && unread > 0) {
      setItems((prev) => prev.map((n) => ({ ...n, read: true })));
      try { await markAll(); } catch { /* noop */ }
    }
  };

  const onItemClick = async (n: DbNotification) => {
    if (!n.read) {
      setItems((prev) => prev.map((x) => x.id === n.id ? { ...x, read: true } : x));
      try { await markOne({ data: { id: n.id } }); } catch { /* noop */ }
    }
    setOpen(false);
  };

  const onClearAll = async () => {
    setItems([]);
    try { await clearAllFn(); } catch { /* noop */ }
  };

  const onDelete = async (e: React.MouseEvent, id: string) => {
    e.preventDefault();
    e.stopPropagation();
    setItems((prev) => prev.filter((x) => x.id !== id));
    try { await deleteOne({ data: { id } }); } catch { /* noop */ }
  };

  return (
    <Popover open={open} onOpenChange={handleOpen}>
      <PopoverTrigger asChild>
        <button
          className="relative w-9 h-9 rounded-xl border border-border/60 hover:border-primary/40 hover:bg-primary/5 flex items-center justify-center transition-all duration-300"
          aria-label="Notificações"
        >
          <Bell className={`w-4 h-4 ${unread > 0 ? "animate-[wiggle_1s_ease-in-out]" : ""}`} />
          {unread > 0 && (
            <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-destructive text-white text-[10px] font-bold flex items-center justify-center animate-pulse shadow-lg shadow-destructive/40">
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[380px] p-0 max-h-[520px] flex flex-col">
        <div className="flex items-center justify-between p-3 border-b">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-primary" />
            <span className="font-semibold text-sm">Notificações</span>
            {unread > 0 && <Badge className="bg-primary/15 text-primary border-0 text-[10px]">{unread} novas</Badge>}
          </div>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="sm" className="h-7 w-7 p-0" asChild>
              <Link to="/notificacoes" onClick={() => setOpen(false)} aria-label="Preferências">
                <Settings className="w-3.5 h-3.5" />
              </Link>
            </Button>
            {items.length > 0 && (
              <Button
                variant="ghost"
                size="sm"
                className="h-7 w-7 p-0"
                onClick={onClearAll}
                aria-label="Limpar tudo"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </Button>
            )}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          {items.length === 0 ? (
            <div className="text-center py-12 px-4">
              <div className="w-12 h-12 rounded-full bg-muted mx-auto mb-3 flex items-center justify-center">
                <Check className="w-5 h-5 text-muted-foreground" />
              </div>
              <p className="text-sm font-medium">Tudo em dia!</p>
              <p className="text-xs text-muted-foreground mt-1">Sem notificações no momento.</p>
            </div>
          ) : (
            <div>
              {items.map((n) => (
                <Link
                  key={n.id}
                  to={(n.cta_to ?? "/dashboard") as never}
                  onClick={() => onItemClick(n)}
                  className={`group flex gap-3 p-3 border-b last:border-0 hover:bg-muted/50 transition-colors ${!n.read ? "bg-primary/5" : ""} ${PRIORITY_RING[n.priority]}`}
                >
                  <div className="text-2xl shrink-0 leading-none mt-0.5">{n.icon ?? "🔔"}</div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-medium text-sm">{n.title}</span>
                      {!n.read && <span className="w-2 h-2 rounded-full bg-primary shrink-0 mt-1.5" />}
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{n.body}</p>
                    <div className="flex items-center justify-between mt-1.5">
                      <span className="text-[10px] text-muted-foreground">{timeAgo(n.created_at)}</span>
                      <div className="flex items-center gap-2">
                        {n.cta_label && (
                          <span className="text-[10px] font-medium text-primary">{n.cta_label} →</span>
                        )}
                        <button
                          onClick={(e) => onDelete(e, n.id)}
                          className="opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-destructive"
                          aria-label="Excluir"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="p-2 border-t bg-muted/30 flex items-center gap-1">
          <Button variant="ghost" size="sm" className="flex-1 text-xs" asChild>
            <Link to="/notificacoes" onClick={() => setOpen(false)}>
              <Settings className="w-3 h-3 mr-1.5" /> Preferências
            </Link>
          </Button>
          <div className="text-[10px] text-muted-foreground px-2 flex items-center gap-1">
            <Sparkles className="w-3 h-3 text-primary" /> IA
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
