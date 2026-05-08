import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Bell, BellOff, Moon, Sparkles } from "lucide-react";
import { toast } from "sonner";
import {
  loadPrefs, savePrefs, requestPushPermission, NOTIF_META,
  type NotifPrefs, type NotifType,
} from "@/lib/notifications";

export const Route = createFileRoute("/notificacoes")({
  head: () => ({
    meta: [
      { title: "Notificações — Bom Estudo Enem" },
      { name: "description", content: "Configure suas preferências de notificação para estudar no seu ritmo." },
    ],
  }),
  component: NotificationsPage,
});

function NotificationsPage() {
  const [prefs, setPrefs] = useState<NotifPrefs>(loadPrefs());
  const [pushStatus, setPushStatus] = useState<NotificationPermission | "unsupported">("default");

  useEffect(() => {
    if (typeof window !== "undefined" && "Notification" in window) {
      setPushStatus(Notification.permission);
    } else {
      setPushStatus("unsupported");
    }
  }, []);

  const update = (patch: Partial<NotifPrefs>) => {
    const next = { ...prefs, ...patch };
    setPrefs(next);
    savePrefs(next);
  };

  const togglePush = async () => {
    if (!prefs.pushEnabled) {
      const ok = await requestPushPermission();
      if (ok) {
        update({ pushEnabled: true });
        setPushStatus("granted");
        toast.success("Notificações push ativadas!");
      } else {
        toast.error("Permissão negada pelo navegador.");
      }
    } else {
      update({ pushEnabled: false });
      toast("Push desativado");
    }
  };

  const types: NotifType[] = ["streak_risk", "mission_pending", "weekly_goal", "level_up", "review_due"];

  return (
    <div className="min-h-screen bg-muted/20">
      <Navbar />
      <section className="max-w-3xl mx-auto px-4 sm:px-6 py-8 md:py-12 space-y-6">
        <div>
          <Badge className="bg-primary/15 text-primary border-0 mb-3">
            <Bell className="w-3 h-3 mr-1" /> Preferências
          </Badge>
          <h1 className="text-3xl md:text-4xl font-display font-bold mb-2">Notificações inteligentes</h1>
          <p className="text-muted-foreground">Escolha como queremos te lembrar de estudar — sem ser chato.</p>
        </div>

        {/* PUSH */}
        <Card className="p-5 md:p-6">
          <div className="flex items-start justify-between gap-4">
            <div className="flex gap-3">
              <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${prefs.pushEnabled ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground"}`}>
                {prefs.pushEnabled ? <Bell className="w-5 h-5" /> : <BellOff className="w-5 h-5" />}
              </div>
              <div>
                <h2 className="font-semibold mb-1">Notificações no navegador</h2>
                <p className="text-sm text-muted-foreground">
                  Receba alertas mesmo com a aba fechada. {pushStatus === "denied" && "Você bloqueou no navegador — libere nas configurações do site."}
                  {pushStatus === "unsupported" && "Não suportado neste dispositivo."}
                </p>
              </div>
            </div>
            <Switch
              checked={prefs.pushEnabled}
              onCheckedChange={togglePush}
              disabled={pushStatus === "denied" || pushStatus === "unsupported"}
            />
          </div>
        </Card>

        {/* TIPOS */}
        <Card className="p-5 md:p-6">
          <div className="flex items-center gap-2 mb-4">
            <Sparkles className="w-5 h-5 text-primary" />
            <h2 className="font-semibold">Tipos de alerta</h2>
          </div>
          <div className="space-y-3">
            {types.map((t) => {
              const meta = NOTIF_META[t];
              return (
                <div key={t} className="flex items-center justify-between gap-4 p-3 rounded-xl border bg-card hover:border-primary/30 transition-colors">
                  <div className="flex gap-3 min-w-0">
                    <div className="text-2xl shrink-0">{meta.emoji}</div>
                    <div className="min-w-0">
                      <div className="font-medium text-sm">{meta.label}</div>
                      <div className="text-xs text-muted-foreground">{meta.description}</div>
                    </div>
                  </div>
                  <Switch
                    checked={prefs[t]}
                    onCheckedChange={(v) => update({ [t]: v } as Partial<NotifPrefs>)}
                  />
                </div>
              );
            })}
          </div>
        </Card>

        {/* QUIET HOURS */}
        <Card className="p-5 md:p-6">
          <div className="flex items-center gap-2 mb-4">
            <Moon className="w-5 h-5 text-primary" />
            <h2 className="font-semibold">Modo silencioso</h2>
          </div>
          <p className="text-sm text-muted-foreground mb-4">Não enviamos push neste intervalo (notificações no app continuam sendo geradas).</p>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Início</label>
              <select
                className="w-full h-10 rounded-lg border bg-background px-3 text-sm"
                value={prefs.quietStart}
                onChange={(e) => update({ quietStart: Number(e.target.value) })}
              >
                {Array.from({ length: 24 }).map((_, h) => (
                  <option key={h} value={h}>{String(h).padStart(2, "0")}:00</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Fim</label>
              <select
                className="w-full h-10 rounded-lg border bg-background px-3 text-sm"
                value={prefs.quietEnd}
                onChange={(e) => update({ quietEnd: Number(e.target.value) })}
              >
                {Array.from({ length: 24 }).map((_, h) => (
                  <option key={h} value={h}>{String(h).padStart(2, "0")}:00</option>
                ))}
              </select>
            </div>
          </div>
        </Card>

        <div className="flex justify-end">
          <Button variant="outline" onClick={() => { savePrefs(prefs); toast.success("Preferências salvas"); }}>
            Salvar preferências
          </Button>
        </div>
      </section>
      <Footer />
    </div>
  );
}
