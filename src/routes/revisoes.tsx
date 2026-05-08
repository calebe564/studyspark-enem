import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Bell, BellRing, BookOpen, Calendar as CalendarIcon, CheckCircle2,
  Clock, Flame, Sparkles, TrendingUp, Zap, AlertTriangle, Trophy, RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import { useStudyPlan } from "@/hooks/useStudyPlan";
import {
  ensureReviews, bucketReviews, markReviewed, snoozeReview,
  priorityLabel, areaInfo, formatRelative, intervalLabel,
  generateReviewsFromPlan, saveReviews,
  type ReviewItem,
} from "@/lib/reviews";

export const Route = createFileRoute("/revisoes")({
  head: () => ({
    meta: [
      { title: "Revisões inteligentes — Bom Estudo Enem" },
      { name: "description", content: "Sistema de revisão automática com curva do esquecimento, calendário e prioridade por matéria fraca." },
    ],
  }),
  component: RevisoesPage,
});

function RevisoesPage() {
  const { plan, loaded, addXp } = useStudyPlan();
  const [items, setItems] = useState<ReviewItem[]>([]);

  useEffect(() => {
    if (!loaded) return;
    setItems(ensureReviews(plan));
  }, [loaded, plan]);

  const buckets = useMemo(() => bucketReviews(items), [items]);
  const total = items.length;
  const completedToday = useMemo(() => {
    const start = new Date(); start.setHours(0, 0, 0, 0);
    return items.filter((i) => i.lastReviewedAt && i.lastReviewedAt >= start.getTime()).length;
  }, [items]);

  const handleReview = (id: string, ok: boolean) => {
    const next = markReviewed(id, ok);
    setItems(next);
    if (ok) {
      addXp(25);
      toast.success("Revisão concluída!", { description: "+25 XP · próxima revisão agendada." });
    } else {
      toast("Tudo bem, vamos revisar de novo em breve.", { description: "Reduzimos o intervalo para reforçar." });
    }
  };

  const handleSnooze = (id: string) => {
    setItems(snoozeReview(id, 1));
    toast("Adiado para amanhã");
  };

  const regenerate = () => {
    if (!plan) return;
    const fresh = generateReviewsFromPlan(plan);
    saveReviews(fresh);
    setItems(fresh);
    toast.success("Plano de revisão recriado");
  };

  if (!loaded) return <div className="min-h-screen" />;

  if (!plan) {
    return (
      <div className="min-h-screen bg-muted/20">
        <Navbar />
        <section className="max-w-2xl mx-auto px-4 py-20 text-center">
          <Card className="p-10">
            <Sparkles className="w-12 h-12 text-primary mx-auto mb-4" />
            <h1 className="text-2xl font-bold mb-3">Faça o diagnóstico primeiro</h1>
            <p className="text-muted-foreground mb-6">Precisamos identificar suas matérias fracas para montar o plano de revisão.</p>
            <Button size="lg" className="bg-gradient-cta shadow-glow" asChild>
              <Link to="/diagnostico">Fazer teste grátis</Link>
            </Button>
          </Card>
        </section>
        <Footer />
      </div>
    );
  }

  const overdueCount = buckets.overdue.length;
  const todayCount = buckets.today.length;

  return (
    <div className="min-h-screen bg-muted/20">
      <Navbar />
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-6 md:py-10 space-y-6">
        {/* HERO */}
        <Card className="p-6 md:p-8 bg-gradient-cta text-white shadow-glow relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-glow opacity-40" />
          <div className="relative grid md:grid-cols-[1fr_auto] gap-6 items-center">
            <div>
              <Badge className="bg-white/20 text-white border-white/30 backdrop-blur mb-3">
                <BellRing className="w-3 h-3 mr-1" /> REVISÃO INTELIGENTE
              </Badge>
              <h1 className="text-2xl md:text-4xl font-display font-bold mb-2">
                Revise antes de esquecer
              </h1>
              <p className="opacity-90 max-w-xl">
                Curva do esquecimento aplicada: 24h, 7 dias e 30 dias. Priorizamos suas matérias mais fracas automaticamente.
              </p>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <Stat icon={AlertTriangle} value={overdueCount} label="atrasadas" />
              <Stat icon={Clock} value={todayCount} label="hoje" />
              <Stat icon={Trophy} value={completedToday} label="feitas" />
            </div>
          </div>
        </Card>

        {/* NOTIFICAÇÃO PRIORITÁRIA */}
        {(overdueCount > 0 || todayCount > 0) && (
          <Card className={`p-4 md:p-5 border-l-4 ${overdueCount > 0 ? "border-l-destructive bg-destructive/5" : "border-l-primary bg-primary/5"} flex items-center gap-4`}>
            <div className={`w-12 h-12 rounded-full flex items-center justify-center shrink-0 ${overdueCount > 0 ? "bg-destructive/15 text-destructive animate-pulse" : "bg-primary/15 text-primary"}`}>
              <Bell className="w-6 h-6" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="font-semibold">
                {overdueCount > 0
                  ? `Você tem ${overdueCount} revisão${overdueCount > 1 ? "ões" : ""} atrasada${overdueCount > 1 ? "s" : ""}`
                  : `${todayCount} revisão${todayCount > 1 ? "ões" : ""} programada${todayCount > 1 ? "s" : ""} para hoje`}
              </div>
              <div className="text-sm text-muted-foreground">
                {overdueCount > 0
                  ? "Revise agora para não quebrar a memorização."
                  : "Conclua para fortalecer o que aprendeu."}
              </div>
            </div>
          </Card>
        )}

        <div className="grid lg:grid-cols-[1fr_360px] gap-5">
          {/* LISTA DE REVISÕES */}
          <div className="space-y-5">
            <ReviewList
              title="Atrasadas"
              icon={AlertTriangle}
              tone="destructive"
              items={buckets.overdue}
              onReview={handleReview}
              onSnooze={handleSnooze}
            />
            <ReviewList
              title="Hoje"
              icon={Flame}
              tone="primary"
              items={buckets.today}
              onReview={handleReview}
              onSnooze={handleSnooze}
            />
            <ReviewList
              title="Próximas"
              icon={CalendarIcon}
              tone="muted"
              items={buckets.upcoming.slice(0, 8)}
              onReview={handleReview}
              onSnooze={handleSnooze}
              upcoming
            />

            {buckets.done.length > 0 && (
              <Card className="p-5">
                <div className="flex items-center gap-2 mb-2">
                  <Trophy className="w-5 h-5 text-warning" />
                  <h3 className="font-semibold">Dominadas</h3>
                  <Badge variant="outline">{buckets.done.length}</Badge>
                </div>
                <p className="text-sm text-muted-foreground">
                  Conteúdos que você revisou várias vezes e já estão consolidados na memória de longo prazo.
                </p>
              </Card>
            )}

            <div className="flex justify-end">
              <Button variant="ghost" size="sm" onClick={regenerate}>
                <RefreshCw className="w-3.5 h-3.5 mr-2" /> Recriar plano de revisão
              </Button>
            </div>
          </div>

          {/* SIDEBAR */}
          <div className="space-y-5">
            <ReviewCalendar items={items} />
            <PriorityLegend />
            <Card className="p-5 bg-gradient-to-br from-primary/10 via-fuchsia-500/5 to-transparent">
              <div className="flex items-center gap-2 mb-2">
                <TrendingUp className="w-5 h-5 text-primary" />
                <h3 className="font-semibold">Como funciona</h3>
              </div>
              <ol className="text-sm text-muted-foreground space-y-2 list-decimal pl-4">
                <li>Após estudar um conteúdo, ele entra na fila.</li>
                <li>Te lembramos em <b>24h</b>, <b>7 dias</b> e <b>30 dias</b>.</li>
                <li>Acertando, o intervalo aumenta. Errando, volta para o início.</li>
                <li>Matérias fracas têm prioridade automática.</li>
              </ol>
            </Card>
          </div>
        </div>
      </section>
      <Footer />
    </div>
  );
}

function Stat({ icon: Icon, value, label }: { icon: any; value: number | string; label: string }) {
  return (
    <div className="bg-white/15 backdrop-blur rounded-xl px-4 py-3 text-center min-w-[80px]">
      <Icon className="w-4 h-4 mx-auto mb-1 opacity-90" />
      <div className="text-xl font-bold leading-none">{value}</div>
      <div className="text-[10px] opacity-90 mt-1">{label}</div>
    </div>
  );
}

function ReviewList({
  title, icon: Icon, tone, items, onReview, onSnooze, upcoming,
}: {
  title: string; icon: any; tone: "destructive" | "primary" | "muted";
  items: ReviewItem[];
  onReview: (id: string, ok: boolean) => void;
  onSnooze: (id: string) => void;
  upcoming?: boolean;
}) {
  if (items.length === 0) return null;
  const toneClass = {
    destructive: "text-destructive",
    primary: "text-primary",
    muted: "text-muted-foreground",
  }[tone];

  return (
    <Card className="p-5">
      <div className="flex items-center gap-2 mb-4">
        <Icon className={`w-5 h-5 ${toneClass}`} />
        <h2 className="font-semibold">{title}</h2>
        <Badge variant="outline">{items.length}</Badge>
      </div>
      <div className="space-y-2">
        {items.map((it) => (
          <ReviewRow key={it.id} item={it} onReview={onReview} onSnooze={onSnooze} upcoming={upcoming} />
        ))}
      </div>
    </Card>
  );
}

function ReviewRow({
  item, onReview, onSnooze, upcoming,
}: {
  item: ReviewItem;
  onReview: (id: string, ok: boolean) => void;
  onSnooze: (id: string) => void;
  upcoming?: boolean;
}) {
  const area = areaInfo(item.area);
  const prio = priorityLabel(item.weakness);
  const prioClass = {
    high: "border-destructive/40 text-destructive bg-destructive/10",
    mid: "border-warning/40 text-warning bg-warning/10",
    low: "border-success/40 text-success bg-success/10",
  }[prio.tone];

  return (
    <div className="group flex items-center gap-3 p-3 rounded-xl border bg-card hover:border-primary/40 hover:shadow-sm transition-all">
      <span className="w-1 h-12 rounded-full shrink-0" style={{ background: area.color }} />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap mb-1">
          <span className="text-xs text-muted-foreground">{area.name}</span>
          <Badge variant="outline" className={`text-[10px] ${prioClass}`}>{prio.label}</Badge>
          <Badge variant="outline" className="text-[10px]">
            {item.stage === 0 ? "1ª revisão" : `etapa ${item.stage + 1}/5`}
          </Badge>
        </div>
        <div className="font-medium text-sm truncate">{item.topic}</div>
        <div className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
          <Clock className="w-3 h-3" />
          {formatRelative(item.nextReviewAt)}
          <span className="opacity-50">·</span>
          próximo intervalo {intervalLabel(item.stage)}
        </div>
      </div>
      <div className="flex flex-col sm:flex-row gap-1.5 shrink-0">
        {!upcoming && (
          <>
            <Button size="sm" variant="outline" onClick={() => onSnooze(item.id)} className="h-8">
              Adiar
            </Button>
            <Button size="sm" variant="outline" onClick={() => onReview(item.id, false)} className="h-8">
              Errei
            </Button>
            <Button size="sm" onClick={() => onReview(item.id, true)} className="h-8 bg-gradient-cta">
              <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Revisei
            </Button>
          </>
        )}
        {upcoming && (
          <Button size="sm" variant="ghost" className="h-8">
            <BookOpen className="w-3.5 h-3.5 mr-1" /> Ver
          </Button>
        )}
      </div>
    </div>
  );
}

function ReviewCalendar({ items }: { items: ReviewItem[] }) {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const days = Array.from({ length: 28 }, (_, i) => {
    const d = new Date(today);
    d.setDate(today.getDate() + i);
    return d;
  });

  const countByDay = (d: Date) => {
    const start = d.getTime();
    const end = start + 24 * 60 * 60 * 1000;
    return items.filter((it) => it.nextReviewAt >= start && it.nextReviewAt < end && it.stage < 4).length;
  };

  const max = Math.max(1, ...days.map(countByDay));
  const monthLabel = today.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });

  return (
    <Card className="p-5">
      <div className="flex items-center gap-2 mb-3">
        <CalendarIcon className="w-5 h-5 text-primary" />
        <h3 className="font-semibold">Calendário</h3>
      </div>
      <div className="text-xs text-muted-foreground mb-3 capitalize">{monthLabel} · próximas 4 semanas</div>
      <div className="grid grid-cols-7 gap-1.5">
        {["D", "S", "T", "Q", "Q", "S", "S"].map((d, i) => (
          <div key={i} className="text-[10px] text-center text-muted-foreground">{d}</div>
        ))}
        {/* leading blanks to align first row to weekday */}
        {Array.from({ length: today.getDay() }).map((_, i) => (
          <div key={`b-${i}`} />
        ))}
        {days.map((d, i) => {
          const c = countByDay(d);
          const intensity = c === 0 ? 0 : Math.min(1, c / max);
          const isToday = i === 0;
          return (
            <div
              key={i}
              className={`aspect-square rounded-lg flex flex-col items-center justify-center text-[10px] border transition-all ${
                isToday ? "ring-2 ring-primary" : ""
              }`}
              style={{
                background: c === 0
                  ? "transparent"
                  : `color-mix(in oklab, var(--primary) ${15 + intensity * 60}%, transparent)`,
                borderColor: c === 0 ? "var(--border)" : "color-mix(in oklab, var(--primary) 40%, transparent)",
              }}
              title={`${c} revisão(ões)`}
            >
              <span className={c > 0 ? "font-semibold" : "text-muted-foreground"}>{d.getDate()}</span>
              {c > 0 && <span className="text-[9px] opacity-80">{c}</span>}
            </div>
          );
        })}
      </div>
      <div className="flex items-center gap-3 mt-3 text-[10px] text-muted-foreground">
        <span>Menos</span>
        <div className="flex gap-1">
          {[0.15, 0.35, 0.55, 0.75, 0.95].map((v) => (
            <span key={v} className="w-3 h-3 rounded" style={{ background: `color-mix(in oklab, var(--primary) ${v * 100}%, transparent)` }} />
          ))}
        </div>
        <span>Mais</span>
      </div>
    </Card>
  );
}

function PriorityLegend() {
  return (
    <Card className="p-5">
      <div className="flex items-center gap-2 mb-3">
        <Zap className="w-5 h-5 text-warning" />
        <h3 className="font-semibold">Sistema de prioridade</h3>
      </div>
      <div className="space-y-2 text-sm">
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-destructive" />
          <span className="font-medium">Alta</span>
          <span className="text-muted-foreground text-xs">matérias fracas (&lt;50%)</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-warning" />
          <span className="font-medium">Média</span>
          <span className="text-muted-foreground text-xs">desempenho intermediário</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-success" />
          <span className="font-medium">Manutenção</span>
          <span className="text-muted-foreground text-xs">conteúdos dominados</span>
        </div>
      </div>
    </Card>
  );
}
