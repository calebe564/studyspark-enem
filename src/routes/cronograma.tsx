import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { RequireAuth } from "@/components/RequireAuth";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { toast } from "sonner";
import {
  Sparkles, Calendar, CheckCircle2, SkipForward, Brain, Flame,
  TrendingUp, Target, Loader2, RefreshCw, Pause, Play, Zap,
} from "lucide-react";
import {
  getActivePlan, generatePlan, completeTask, skipTask,
  reorganizePlan, predictTri, updatePlanSettings,
} from "@/lib/cronograma.functions";
import { completeTaskResilient } from "@/lib/offline-actions";

export const Route = createFileRoute("/cronograma")({
  head: () => ({
    meta: [
      { title: "Cronograma Inteligente - Zuri IA" },
      { name: "description", content: "A Zuri IA monta seu cronograma de estudos personalizado e adapta em tempo real." },
    ],
  }),
  component: () => (
    <RequireAuth>
      <CronogramaPage />
    </RequireAuth>
  ),
});

const DAYS = [
  { k: "mon", l: "Seg" }, { k: "tue", l: "Ter" }, { k: "wed", l: "Qua" },
  { k: "thu", l: "Qui" }, { k: "fri", l: "Sex" }, { k: "sat", l: "Sáb" }, { k: "sun", l: "Dom" },
] as const;

const KIND_LABEL: Record<string, string> = {
  study: "Estudo", review: "Revisão", simulado: "Simulado", redacao: "Redação", pausa: "Pausa",
};
const KIND_COLOR: Record<string, string> = {
  study: "bg-primary/10 text-primary border-primary/30",
  review: "bg-accent/10 text-accent-foreground border-accent/30",
  simulado: "bg-amber-500/10 text-amber-600 border-amber-500/30",
  redacao: "bg-fuchsia-500/10 text-fuchsia-600 border-fuchsia-500/30",
  pausa: "bg-muted text-muted-foreground border-border",
};

function CronogramaPage() {
  const qc = useQueryClient();
  const getPlan = useServerFn(getActivePlan);
  const { data, isLoading } = useQuery({
    queryKey: ["cronograma"],
    queryFn: () => getPlan(),
  });

  if (isLoading) {
    return (
      <Shell>
        <div className="flex items-center justify-center py-24">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </Shell>
    );
  }

  if (!data?.plan) return <Shell><Onboarding onCreated={() => qc.invalidateQueries({ queryKey: ["cronograma"] })} /></Shell>;

  return <Shell><PlanView data={data} /></Shell>;
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="container max-w-6xl py-8 px-4">{children}</main>
      <Footer />
    </div>
  );
}

// --------------- ONBOARDING ---------------

function Onboarding({ onCreated }: { onCreated: () => void }) {
  const gen = useServerFn(generatePlan);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    goal_course: "", goal_university: "", target_score: 750,
    daily_minutes: 120, intensity: "normal" as "leve" | "normal" | "intenso",
    routine_notes: "", weak: "", strong: "",
    days: ["mon", "tue", "wed", "thu", "fri", "sat"] as string[],
    exam_date: "",
  });

  const toggleDay = (k: string) =>
    setForm((f) => ({ ...f, days: f.days.includes(k) ? f.days.filter((d) => d !== k) : [...f.days, k] }));

  const submit = async () => {
    if (!form.goal_course.trim()) return toast.error("Informe o curso desejado.");
    if (form.days.length === 0) return toast.error("Escolha pelo menos 1 dia.");
    setLoading(true);
    try {
      await gen({
        data: {
          goal_course: form.goal_course.trim(),
          goal_university: form.goal_university.trim(),
          target_score: form.target_score,
          daily_minutes: form.daily_minutes,
          intensity: form.intensity,
          routine_notes: form.routine_notes.trim(),
          weak_subjects: form.weak.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 15),
          strong_subjects: form.strong.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 15),
          available_days: form.days as Array<"mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun">,
          ...(form.exam_date ? { exam_date: form.exam_date } : {}),
        },
      });
      toast.success("A Zuri IA montou seu cronograma!");
      onCreated();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha ao gerar cronograma.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto">
      <div className="text-center mb-8">
        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 text-primary mb-4">
          <Sparkles className="h-4 w-4" />
          <span className="text-sm font-medium">Zuri IA</span>
        </div>
        <h1 className="text-3xl md:text-4xl font-bold mb-2">Vamos montar seu cronograma</h1>
        <p className="text-muted-foreground">Responda em 1 minuto. A IA personaliza tudo pra você.</p>
      </div>

      <Card className="p-6 space-y-5">
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <Label>Curso desejado *</Label>
            <Input value={form.goal_course} onChange={(e) => setForm({ ...form, goal_course: e.target.value })} placeholder="Ex: Medicina" />
          </div>
          <div>
            <Label>Faculdade dos sonhos</Label>
            <Input value={form.goal_university} onChange={(e) => setForm({ ...form, goal_university: e.target.value })} placeholder="Ex: USP" />
          </div>
        </div>

        <div className="grid sm:grid-cols-3 gap-4">
          <div>
            <Label>Nota alvo (TRI)</Label>
            <Input type="number" min={300} max={1000} value={form.target_score} onChange={(e) => setForm({ ...form, target_score: Number(e.target.value) })} />
          </div>
          <div>
            <Label>Minutos por dia</Label>
            <Input type="number" min={30} max={720} value={form.daily_minutes} onChange={(e) => setForm({ ...form, daily_minutes: Number(e.target.value) })} />
          </div>
          <div>
            <Label>Data do ENEM</Label>
            <Input type="date" value={form.exam_date} onChange={(e) => setForm({ ...form, exam_date: e.target.value })} />
          </div>
        </div>

        <div>
          <Label>Intensidade</Label>
          <div className="flex gap-2 mt-1">
            {(["leve", "normal", "intenso"] as const).map((i) => (
              <Button key={i} type="button" variant={form.intensity === i ? "default" : "outline"} size="sm" onClick={() => setForm({ ...form, intensity: i })}>
                {i === "leve" ? "Leve" : i === "normal" ? "Normal" : "Intenso"}
              </Button>
            ))}
          </div>
        </div>

        <div>
          <Label>Dias disponíveis</Label>
          <div className="flex gap-2 flex-wrap mt-1">
            {DAYS.map((d) => (
              <Button key={d.k} type="button" variant={form.days.includes(d.k) ? "default" : "outline"} size="sm" onClick={() => toggleDay(d.k)}>
                {d.l}
              </Button>
            ))}
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <Label>Matérias fracas (vírgulas)</Label>
            <Input value={form.weak} onChange={(e) => setForm({ ...form, weak: e.target.value })} placeholder="Ex: Química, Física" />
          </div>
          <div>
            <Label>Matérias fortes</Label>
            <Input value={form.strong} onChange={(e) => setForm({ ...form, strong: e.target.value })} placeholder="Ex: História, Redação" />
          </div>
        </div>

        <div>
          <Label>Sua rotina (opcional)</Label>
          <Textarea rows={3} value={form.routine_notes} onChange={(e) => setForm({ ...form, routine_notes: e.target.value })} placeholder="Ex: Trabalho até 18h, estudo à noite, sábado livre…" />
        </div>

        <Button size="lg" className="w-full" disabled={loading} onClick={submit}>
          {loading ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Zuri IA pensando…</> : <><Sparkles className="h-4 w-4 mr-2" /> Gerar meu cronograma</>}
        </Button>
      </Card>
    </div>
  );
}

// --------------- PLAN VIEW ---------------

type PlanData = Awaited<ReturnType<ReturnType<typeof useServerFn<typeof getActivePlan>>>>;

function PlanView({ data }: { data: PlanData }) {
  const qc = useQueryClient();
  const { plan, tasks, prediction } = data;
  if (!plan) return null;

  const complete = useServerFn(completeTask);
  const skip = useServerFn(skipTask);
  const reorganize = useServerFn(reorganizePlan);
  const predict = useServerFn(predictTri);
  const updateSettings = useServerFn(updatePlanSettings);

  const invalidate = () => qc.invalidateQueries({ queryKey: ["cronograma"] });

  const completeM = useMutation({
    mutationFn: (id: string) => completeTaskResilient(complete, id),
    onSuccess: (r) => {
      if (r.queued) {
        // toast já mostrado pelo helper; revalida quando voltar online
      } else {
        const xp = (r.result as { xp?: number } | undefined)?.xp ?? 0;
        toast.success(`+${xp} XP! 🔥`);
      }
      invalidate();
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Erro"),
  });
  const skipM = useMutation({
    mutationFn: (id: string) => skip({ data: { id } }),
    onSuccess: () => { toast("Tarefa pulada."); invalidate(); },
  });
  const reorganizeM = useMutation({
    mutationFn: () => reorganize(),
    onSuccess: (r) => { toast.success(r.message); invalidate(); },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Erro"),
  });
  const predictM = useMutation({
    mutationFn: () => predict(),
    onSuccess: () => { toast.success("Previsão atualizada!"); invalidate(); },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Erro"),
  });
  const settingsM = useMutation({
    mutationFn: (p: {
      status?: "active" | "paused" | "archived";
      intensity?: "leve" | "normal" | "intenso";
      daily_minutes?: number;
    }) => updateSettings({ data: p }),
    onSuccess: () => invalidate(),
  });

  const todayStr = new Date().toISOString().slice(0, 10);
  const overdueCount = tasks.filter((t) => t.status === "pending" && t.scheduled_date < todayStr).length;
  const doneCount = tasks.filter((t) => t.status === "done").length;
  const totalCount = tasks.length;
  const progressPct = totalCount ? Math.round((doneCount / totalCount) * 100) : 0;

  // Agrupar por data
  const byDate = new Map<string, typeof tasks>();
  for (const t of tasks) {
    const arr = byDate.get(t.scheduled_date) ?? [];
    arr.push(t);
    byDate.set(t.scheduled_date, arr);
  }
  const sortedDates = Array.from(byDate.keys()).sort();

  return (
    <div className="space-y-6">
      {/* HEADER */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-medium mb-2">
            <Sparkles className="h-3 w-3" /> Zuri IA
          </div>
          <h1 className="text-3xl md:text-4xl font-bold">Seu cronograma</h1>
          <p className="text-muted-foreground mt-1">
            Meta: <strong>{plan.goal_course}</strong>
            {plan.goal_university ? <> • {plan.goal_university}</> : null}
            <> • Nota alvo {plan.target_score}</>
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          {plan.status === "active" ? (
            <Button variant="outline" size="sm" onClick={() => settingsM.mutate({ status: "paused" })}>
              <Pause className="h-4 w-4 mr-1" /> Pausar
            </Button>
          ) : (
            <Button variant="outline" size="sm" onClick={() => settingsM.mutate({ status: "active" })}>
              <Play className="h-4 w-4 mr-1" /> Retomar
            </Button>
          )}
          {(["leve", "normal", "intenso"] as const).map((i) => (
            <Button key={i} size="sm" variant={plan.intensity === i ? "default" : "outline"} onClick={() => settingsM.mutate({ intensity: i })}>
              {i === "intenso" ? <Zap className="h-3 w-3 mr-1" /> : null}
              {i}
            </Button>
          ))}
        </div>
      </div>

      {/* STATS */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard icon={CheckCircle2} label="Concluídas" value={`${doneCount}/${totalCount}`} accent="text-emerald-600" />
        <StatCard icon={Flame} label="Atrasadas" value={String(overdueCount)} accent={overdueCount > 0 ? "text-orange-600" : "text-muted-foreground"} />
        <StatCard icon={Target} label="Progresso" value={`${progressPct}%`} accent="text-primary" />
        <StatCard
          icon={TrendingUp}
          label="TRI prevista"
          value={prediction ? String(prediction.predicted_score) : "—"}
          accent="text-fuchsia-600"
        />
      </div>

      <Progress value={progressPct} className="h-2" />

      {/* ACTIONS */}
      <div className="flex gap-2 flex-wrap">
        <Button onClick={() => reorganizeM.mutate()} disabled={reorganizeM.isPending || overdueCount === 0} variant="default">
          {reorganizeM.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <RefreshCw className="h-4 w-4 mr-2" />}
          Reorganizar com a IA {overdueCount > 0 ? `(${overdueCount} atrasadas)` : ""}
        </Button>
        <Button onClick={() => predictM.mutate()} disabled={predictM.isPending} variant="outline">
          {predictM.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Brain className="h-4 w-4 mr-2" />}
          Prever minha nota TRI
        </Button>
      </div>

      {/* PREDICTION */}
      {prediction ? (
        <Card className="p-5 bg-gradient-to-br from-primary/5 to-fuchsia-500/5 border-primary/20">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Brain className="h-5 w-5 text-primary" />
              <h3 className="font-semibold">Previsão da Zuri IA</h3>
              {prediction.trend ? <Badge variant="outline">{prediction.trend}</Badge> : null}
            </div>
            <div className="text-right">
              <div className="text-2xl font-bold">{prediction.predicted_score}</div>
              <div className="text-xs text-muted-foreground">{prediction.approval_chance}% chance de aprovação</div>
            </div>
          </div>
          {prediction.advice ? <p className="text-sm text-muted-foreground italic">"{prediction.advice}"</p> : null}
        </Card>
      ) : null}

      {/* CALENDAR */}
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <Calendar className="h-5 w-5 text-primary" />
          <h2 className="text-xl font-semibold">Próximos dias</h2>
        </div>
        {sortedDates.length === 0 ? (
          <Card className="p-8 text-center text-muted-foreground">Nenhuma tarefa programada.</Card>
        ) : (
          sortedDates.map((date) => {
            const dayTasks = byDate.get(date) ?? [];
            const isToday = date === todayStr;
            const isPast = date < todayStr;
            const dt = new Date(date + "T12:00:00");
            const dayLabel = dt.toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "short" });
            return (
              <Card key={date} className={`p-4 ${isToday ? "border-primary border-2" : ""}`}>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-semibold capitalize">
                    {dayLabel} {isToday && <Badge className="ml-2">Hoje</Badge>}
                    {isPast && !isToday && <Badge variant="outline" className="ml-2">Atrasado</Badge>}
                  </h3>
                  <span className="text-xs text-muted-foreground">{dayTasks.length} tarefas</span>
                </div>
                <div className="space-y-2">
                  {dayTasks.map((t) => (
                    <div key={t.id} className={`flex items-center gap-3 p-3 rounded-lg border ${t.status === "done" ? "bg-emerald-500/5 opacity-60" : t.status === "skipped" ? "opacity-40" : "bg-card"}`}>
                      <Badge className={KIND_COLOR[t.kind] ?? ""} variant="outline">{KIND_LABEL[t.kind] ?? t.kind}</Badge>
                      <div className="flex-1 min-w-0">
                        <div className={`font-medium truncate ${t.status === "done" ? "line-through" : ""}`}>{t.topic}</div>
                        <div className="text-xs text-muted-foreground">
                          {t.start_time ? t.start_time.slice(0, 5) + " • " : ""}
                          {t.duration_minutes} min
                          {t.area ? " • " + t.area : ""}
                        </div>
                      </div>
                      {t.status === "pending" && (
                        <div className="flex gap-1">
                          <Button size="sm" variant="outline" onClick={() => skipM.mutate(t.id)} disabled={skipM.isPending}>
                            <SkipForward className="h-3 w-3" />
                          </Button>
                          <Button size="sm" onClick={() => completeM.mutate(t.id)} disabled={completeM.isPending}>
                            <CheckCircle2 className="h-3 w-3 mr-1" /> +{t.xp_reward} XP
                          </Button>
                        </div>
                      )}
                      {t.status === "done" && <CheckCircle2 className="h-5 w-5 text-emerald-600" />}
                    </div>
                  ))}
                </div>
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
}

function StatCard({ icon: Icon, label, value, accent }: { icon: React.ComponentType<{ className?: string }>; label: string; value: string; accent: string }) {
  return (
    <Card className="p-4">
      <div className="flex items-center gap-3">
        <Icon className={`h-5 w-5 ${accent}`} />
        <div>
          <div className="text-xs text-muted-foreground">{label}</div>
          <div className="text-xl font-bold">{value}</div>
        </div>
      </div>
    </Card>
  );
}
