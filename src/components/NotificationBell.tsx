import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Bell, Check, Trash2, Settings } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Popover, PopoverContent, PopoverTrigger,
} from "@/components/ui/popover";
import {
  loadNotifs, generateNotifications, markAllRead, markRead, clearAll,
  touchActive, timeAgo, NOTIF_META, type AppNotification,
} from "@/lib/notifications";
import { useStudyPlan } from "@/hooks/useStudyPlan";

export function NotificationBell() {
  const { plan, loaded } = useStudyPlan();
  const [items, setItems] = useState<AppNotification[]>([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!loaded) return;
    touchActive();
    setItems(generateNotifications(plan));
  }, [loaded, plan]);

  // refresh every 5 min
  useEffect(() => {
    const id = setInterval(() => setItems(generateNotifications(plan)), 5 * 60 * 1000);
    return () => clearInterval(id);
  }, [plan]);

  const unread = items.filter((i) => !i.read).length;

  const handleOpen = (v: boolean) => {
    setOpen(v);
    if (!v && unread > 0) setItems(markAllRead());
  };

  return (
    <Popover open={open} onOpenChange={handleOpen}>
      <PopoverTrigger asChild>
        <button
          className="relative w-9 h-9 rounded-xl border border-border/60 hover:border-primary/40 hover:bg-primary/5 flex items-center justify-center transition-colors"
          aria-label="Notificações"
        >
          <Bell className="w-4 h-4" />
          {unread > 0 && (
            <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-destructive text-white text-[10px] font-bold flex items-center justify-center animate-pulse">
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[360px] p-0 max-h-[500px] flex flex-col">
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
              <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => setItems(clearAll())} aria-label="Limpar">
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
              {items.map((n) => {
                const meta = NOTIF_META[n.type];
                return (
                  <Link
                    key={n.id}
                    to={n.cta?.to ?? "/dashboard"}
                    onClick={() => { markRead(n.id); setOpen(false); }}
                    className={`flex gap-3 p-3 border-b last:border-0 hover:bg-muted/50 transition-colors ${!n.read ? "bg-primary/5" : ""}`}
                  >
                    <div className="text-2xl shrink-0 leading-none mt-0.5">{meta.emoji}</div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-medium text-sm">{n.title}</span>
                        {!n.read && <span className="w-2 h-2 rounded-full bg-primary shrink-0 mt-1.5" />}
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{n.body}</p>
                      <div className="flex items-center justify-between mt-1.5">
                        <span className="text-[10px] text-muted-foreground">{timeAgo(n.createdAt)}</span>
                        {n.cta && <span className="text-[10px] font-medium text-primary">{n.cta.label} →</span>}
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        <div className="p-2 border-t bg-muted/30">
          <Button variant="ghost" size="sm" className="w-full text-xs" asChild>
            <Link to="/notificacoes" onClick={() => setOpen(false)}>
              <Settings className="w-3 h-3 mr-1.5" /> Preferências de notificação
            </Link>
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
