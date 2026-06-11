import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Navbar } from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Switch } from "@/components/ui/switch";
import { generateGuardianReport, type Period } from "@/lib/guardianReport";
import { toast } from "sonner";
import {
  Users, Calendar, TrendingUp, TrendingDown, Target, FileText, Bell,
  Download, AlertTriangle, CheckCircle2, Clock, BookOpen, Flame,
  Mail, MessageCircle, ShieldCheck
} from "lucide-react";

export const Route = createFileRoute("/responsavel")({
  head: () => ({
    meta: [
      { title: "Painel do Responsável | Norta Academy" },
      { name: "description", content: "Acompanhe a frequência, desempenho, simulados e metas do seu filho com relatórios e alertas." },
      { property: "og:title", content: "Painel do Responsável" },
      { property: "og:description", content: "Acompanhamento profissional dos estudos." },
    ],
  }),
  component: ResponsavelPage,
});

const STORAGE = "bomestudo:guardian:v1";

const STUDENTS = [
  { id: "s1", name: "Mariana Souza", grade: "3º ano · ENEM 2026", initial: "M", color: "from-fuchsia-500 to-purple-600",
    frequency: 87, performance: 712, performanceTrend: 24, hours: 38, hoursTrend: 6,
    streak: 14, weeklyGoal: 200, weeklyDone: 162, target: 800,
    subjects: [
      { name: "Matemática", score: 68, trend: 5 },
      { name: "Linguagens", score: 82, trend: 3 },
      { name: "Humanas", score: 75, trend: -2 },
      { name: "Natureza", score: 61, trend: 8 },
      { name: "Redação", score: 880, trend: 40, max: 1000 },
    ],
    weekly: [3.2, 2.5, 4.1, 1.8, 3.6, 5.2, 2.0],
    simulados: [
      { id: "1", name: "Simulado #07 ENEM", date: "12 out", score: 712, change: 24 },
      { id: "2", name: "Simulado #06 ENEM", date: "28 set", score: 688, change: 12 },
      { id: "3", name: "Diagnóstico oficial", date: "10 set", score: 676, change: 0 },
    ],
  },
  { id: "s2", name: "Lucas Souza", grade: "2º ano · ENEM 2027", initial: "L", color: "from-sky-500 to-cyan-500",
    frequency: 64, performance: 612, performanceTrend: -8, hours: 21, hoursTrend: -3,
    streak: 3, weeklyGoal: 150, weeklyDone: 84, target: 750,
    subjects: [
      { name: "Matemática", score: 54, trend: -4 },
      { name: "Linguagens", score: 71, trend: 2 },
      { name: "Humanas", score: 66, trend: -1 },
      { name: "Natureza", score: 58, trend: 0 },
      { name: "Redação", score: 720, trend: -20, max: 1000 },
    ],
    weekly: [1.0, 0, 2.2, 1.5, 0.5, 3.0, 0],
    simulados: [
      { id: "1", name: "Simulado #07 ENEM", date: "12 out", score: 612, change: -8 },
      { id: "2", name: "Simulado #06 ENEM", date: "28 set", score: 620, change: 4 },
    ],
  },
];

type Student = typeof STUDENTS[number];

interface Settings {
  weeklyReport: boolean;
  performanceAlerts: boolean;
  attendanceAlerts: boolean;
  channelEmail: boolean;
  channelWhats: boolean;
}

function ResponsavelPage() {
  const [activeId, setActiveId] = useState(STUDENTS[0].id);
  const [settings, setSettings] = useState<Settings>({
    weeklyReport: true,
    performanceAlerts: true,
    attendanceAlerts: true,
    channelEmail: true,
    channelWhats: false,
  });

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE);
      if (raw) setSettings(JSON.parse(raw));
    } catch {}
  }, []);
  useEffect(() => {
    localStorage.setItem(STORAGE, JSON.stringify(settings));
  }, [settings]);

  const student = useMemo(() => STUDENTS.find((s) => s.id === activeId)!, [activeId]);

  const alerts = useMemo(() => {
    const arr: Array<{ type: "warn" | "info" | "ok"; title: string; desc: string }> = [];
    if (student.frequency < 70) arr.push({ type: "warn", title: "Frequência abaixo do esperado", desc: `Apenas ${student.frequency}% de presença nos últimos 14 dias.` });
    if (student.performanceTrend < 0) arr.push({ type: "warn", title: "Queda de desempenho", desc: `Pontuação caiu ${Math.abs(student.performanceTrend)} pontos no último simulado.` });
    if (student.weeklyDone < student.weeklyGoal * 0.5) arr.push({ type: "warn", title: "Meta semanal em risco", desc: `${student.weeklyDone} de ${student.weeklyGoal} questões concluídas.` });
    if (student.streak >= 7) arr.push({ type: "ok", title: "Constância exemplar", desc: `${student.streak} dias consecutivos de estudo.` });
    if (student.performanceTrend > 15) arr.push({ type: "ok", title: "Evolução acelerada", desc: `+${student.performanceTrend} pontos no último simulado.` });
    if (arr.length === 0) arr.push({ type: "info", title: "Tudo em ordem", desc: "Sem alertas no momento." });
    return arr;
  }, [student]);

  const days = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
  const maxWeekly = Math.max(...student.weekly, 1);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navbar />

      {/* HERO */}
      <section className="relative overflow-hidden border-b border-border/50">
        <div className="absolute inset-0 bg-gradient-to-br from-sky-500/10 via-emerald-500/5 to-background" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 py-10">
          <div className="flex items-center gap-2 mb-3">
            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded-full bg-sky-500/15 text-sky-400 border border-sky-500/30">
              <ShieldCheck className="w-3 h-3" /> Painel do Responsável
            </span>
          </div>
          <h1 className="font-display text-3xl sm:text-5xl font-black tracking-tight">
            Acompanhe os estudos com clareza
          </h1>
          <p className="mt-2 text-muted-foreground max-w-2xl">
            Frequência, desempenho, simulados e metas — tudo em um painel simples e confiável, com relatórios automáticos e alertas inteligentes.
          </p>

          {/* Student switcher */}
          <div className="mt-6 flex items-center gap-3 flex-wrap">
            {STUDENTS.map((s) => (
              <button
                key={s.id}
                onClick={() => setActiveId(s.id)}
                className={`flex items-center gap-3 rounded-2xl border px-3 py-2 transition ${
                  s.id === activeId
                    ? "border-foreground bg-card shadow-md"
                    : "border-border/60 bg-card/50 hover:bg-card"
                }`}
              >
                <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${s.color} flex items-center justify-center font-display font-black text-white`}>
                  {s.initial}
                </div>
                <div className="text-left">
                  <div className="font-bold text-sm leading-tight">{s.name}</div>
                  <div className="text-[11px] text-muted-foreground">{s.grade}</div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-10 grid lg:grid-cols-3 gap-6">
        {/* MAIN */}
        <section className="lg:col-span-2 space-y-6">
          {/* KPIs */}
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <KPI icon={Calendar} label="Frequência" value={`${student.frequency}%`} sub="últimos 14 dias" tone={student.frequency >= 80 ? "ok" : student.frequency >= 60 ? "warn" : "bad"} />
            <KPI icon={TrendingUp} label="Pontuação" value={String(student.performance)} sub="último simulado" trend={student.performanceTrend} />
            <KPI icon={Clock} label="Horas estudadas" value={`${student.hours}h`} sub="esta semana" trend={student.hoursTrend} />
            <KPI icon={Flame} label="Sequência" value={`${student.streak}d`} sub="estudando seguidos" tone={student.streak >= 7 ? "ok" : "neutral"} />
          </div>

          {/* Performance by subject */}
          <div className="rounded-2xl border border-border/60 bg-card p-6">
            <div className="flex items-center justify-between mb-5">
              <div>
                <div className="text-xs uppercase tracking-widest text-muted-foreground">Desempenho por área</div>
                <h2 className="font-display text-xl font-bold">Pontuação por matéria</h2>
              </div>
              <BookOpen className="w-5 h-5 text-muted-foreground" />
            </div>
            <ul className="space-y-4">
              {student.subjects.map((s) => {
                const max = s.max || 100;
                const pct = (s.score / max) * 100;
                return (
                  <li key={s.name}>
                    <div className="flex items-center justify-between text-sm mb-1.5">
                      <span className="font-medium">{s.name}</span>
                      <div className="flex items-center gap-2">
                        <span className="font-bold tabular-nums">{s.score}{s.max ? `/${s.max}` : "%"}</span>
                        <Trend value={s.trend} />
                      </div>
                    </div>
                    <Progress value={pct} className="h-2" />
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Weekly attendance chart */}
          <div className="rounded-2xl border border-border/60 bg-card p-6">
            <div className="flex items-center justify-between mb-5">
              <div>
                <div className="text-xs uppercase tracking-widest text-muted-foreground">Frequência semanal</div>
                <h2 className="font-display text-xl font-bold">Horas estudadas por dia</h2>
              </div>
              <span className="text-xs text-muted-foreground">Semana atual</span>
            </div>
            <div className="grid grid-cols-7 gap-2 items-end h-44">
              {student.weekly.map((h, i) => {
                const pct = (h / maxWeekly) * 100;
                return (
                  <div key={i} className="flex flex-col items-center gap-2 h-full">
                    <div className="flex-1 w-full flex items-end">
                      <div
                        className={`w-full rounded-lg ${h === 0 ? "bg-border/40" : "bg-gradient-to-t from-sky-500 to-cyan-400"}`}
                        style={{ height: `${Math.max(pct, h === 0 ? 6 : 12)}%` }}
                        title={`${h}h`}
                      />
                    </div>
                    <div className="text-[10px] text-muted-foreground tabular-nums">{h}h</div>
                    <div className="text-[10px] uppercase tracking-widest text-muted-foreground">{days[i]}</div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Simulados history */}
          <div className="rounded-2xl border border-border/60 bg-card p-6">
            <div className="flex items-center justify-between mb-5">
              <div>
                <div className="text-xs uppercase tracking-widest text-muted-foreground">Simulados</div>
                <h2 className="font-display text-xl font-bold">Histórico recente</h2>
              </div>
              <Button size="sm" variant="outline" asChild>
                <Link to="/simulados"><FileText className="w-4 h-4 mr-1" /> Ver todos</Link>
              </Button>
            </div>
            <ul className="divide-y divide-border/50">
              {student.simulados.map((sim) => (
                <li key={sim.id} className="py-3 flex items-center justify-between">
                  <div>
                    <div className="font-medium">{sim.name}</div>
                    <div className="text-xs text-muted-foreground">{sim.date}</div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-display text-2xl font-black tabular-nums">{sim.score}</span>
                    <Trend value={sim.change} />
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* SIDEBAR */}
        <aside className="space-y-6">
          {/* Goals */}
          <div className="rounded-2xl border border-border/60 bg-card p-6">
            <div className="flex items-center gap-2 mb-4">
              <Target className="w-5 h-5 text-emerald-500" />
              <h3 className="font-display text-lg font-bold">Metas</h3>
            </div>
            <div className="space-y-5">
              <GoalItem
                label="Meta semanal de questões"
                done={student.weeklyDone}
                total={student.weeklyGoal}
                unit="questões"
              />
              <GoalItem
                label={`Meta de pontuação (${student.target} pts)`}
                done={student.performance}
                total={student.target}
                unit="pts"
              />
              <GoalItem
                label="Meta de horas semanais"
                done={Math.round(student.hours)}
                total={40}
                unit="h"
              />
            </div>
          </div>

          {/* Alerts */}
          <div className="rounded-2xl border border-border/60 bg-card p-6">
            <div className="flex items-center gap-2 mb-4">
              <AlertTriangle className="w-5 h-5 text-amber-500" />
              <h3 className="font-display text-lg font-bold">Alertas</h3>
            </div>
            <ul className="space-y-3">
              {alerts.map((a, i) => (
                <li
                  key={i}
                  className={`rounded-xl border p-3 flex items-start gap-2.5 ${
                    a.type === "warn"
                      ? "border-amber-500/30 bg-amber-500/5"
                      : a.type === "ok"
                      ? "border-emerald-500/30 bg-emerald-500/5"
                      : "border-border/60 bg-muted/30"
                  }`}
                >
                  {a.type === "warn" ? <AlertTriangle className="w-4 h-4 text-amber-500 flex-shrink-0 mt-0.5" /> :
                   a.type === "ok" ? <CheckCircle2 className="w-4 h-4 text-emerald-500 flex-shrink-0 mt-0.5" /> :
                   <Bell className="w-4 h-4 text-muted-foreground flex-shrink-0 mt-0.5" />}
                  <div className="min-w-0">
                    <div className="font-medium text-sm">{a.title}</div>
                    <div className="text-xs text-muted-foreground">{a.desc}</div>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          {/* Notifications */}
          <div className="rounded-2xl border border-border/60 bg-card p-6">
            <div className="flex items-center gap-2 mb-4">
              <Bell className="w-5 h-5 text-sky-500" />
              <h3 className="font-display text-lg font-bold">Notificações</h3>
            </div>
            <ToggleRow label="Relatório semanal" desc="Toda segunda às 8h" checked={settings.weeklyReport} onChange={(v) => setSettings({ ...settings, weeklyReport: v })} />
            <ToggleRow label="Alertas de desempenho" desc="Quando houver queda" checked={settings.performanceAlerts} onChange={(v) => setSettings({ ...settings, performanceAlerts: v })} />
            <ToggleRow label="Alertas de frequência" desc="Falta de estudo por 3+ dias" checked={settings.attendanceAlerts} onChange={(v) => setSettings({ ...settings, attendanceAlerts: v })} />

            <div className="my-4 h-px bg-border/60" />

            <div className="text-[10px] uppercase tracking-widest text-muted-foreground mb-2">Canais</div>
            <ToggleRow label="Email" icon={Mail} checked={settings.channelEmail} onChange={(v) => setSettings({ ...settings, channelEmail: v })} />
            <ToggleRow label="WhatsApp" icon={MessageCircle} checked={settings.channelWhats} onChange={(v) => setSettings({ ...settings, channelWhats: v })} />
          </div>

          {/* Reports */}
          <div className="rounded-2xl border border-border/60 bg-gradient-to-br from-sky-500/10 via-background to-emerald-500/10 p-6">
            <div className="flex items-center gap-2 mb-2">
              <FileText className="w-5 h-5 text-sky-500" />
              <h3 className="font-display text-lg font-bold">Relatórios</h3>
            </div>
            <p className="text-sm text-muted-foreground mb-4">
              Baixe um relatório completo com todos os indicadores do período.
            </p>
            <div className="space-y-2">
              {(["semanal","mensal","trimestral"] as Period[]).map((p) => (
                <Button
                  key={p}
                  size="sm"
                  className="w-full justify-start"
                  variant="outline"
                  onClick={() => {
                    try {
                      generateGuardianReport(student, p);
                      toast.success(`Relatório ${p} gerado`, { description: `Download iniciado para ${student.name}.` });
                    } catch (e) {
                      toast.error("Falha ao gerar PDF", { description: String(e) });
                    }
                  }}
                >
                  <Download className="w-4 h-4 mr-2" />
                  {p === "semanal" && "Relatório semanal (PDF)"}
                  {p === "mensal" && "Relatório mensal (PDF)"}
                  {p === "trimestral" && "Boletim trimestral (PDF)"}
                </Button>
              ))}
            </div>
          </div>
        </aside>
      </main>
    </div>
  );
}

function KPI({
  icon: Icon, label, value, sub, trend, tone,
}: {
  icon: typeof Users; label: string; value: string; sub: string;
  trend?: number; tone?: "ok" | "warn" | "bad" | "neutral";
}) {
  const toneCls =
    tone === "ok" ? "border-emerald-500/30 bg-emerald-500/5" :
    tone === "warn" ? "border-amber-500/30 bg-amber-500/5" :
    tone === "bad" ? "border-rose-500/30 bg-rose-500/5" :
    "border-border/60 bg-card";
  return (
    <div className={`rounded-2xl border p-4 ${toneCls}`}>
      <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-widest text-muted-foreground">
        <Icon className="w-3.5 h-3.5" /> {label}
      </div>
      <div className="font-display text-3xl font-black mt-1.5 tabular-nums">{value}</div>
      <div className="flex items-center justify-between mt-1">
        <span className="text-[11px] text-muted-foreground">{sub}</span>
        {trend !== undefined && <Trend value={trend} />}
      </div>
    </div>
  );
}

function Trend({ value }: { value: number }) {
  if (value === 0) return <span className="text-[11px] text-muted-foreground">—</span>;
  const positive = value > 0;
  const Icon = positive ? TrendingUp : TrendingDown;
  return (
    <span className={`inline-flex items-center gap-0.5 text-[11px] font-bold ${positive ? "text-emerald-500" : "text-rose-500"}`}>
      <Icon className="w-3 h-3" /> {positive ? "+" : ""}{value}
    </span>
  );
}

function GoalItem({ label, done, total, unit }: { label: string; done: number; total: number; unit: string }) {
  const pct = Math.min(100, Math.round((done / total) * 100));
  return (
    <div>
      <div className="flex items-center justify-between text-sm mb-1.5">
        <span className="font-medium">{label}</span>
        <span className="text-xs text-muted-foreground tabular-nums">{done}/{total} {unit}</span>
      </div>
      <Progress value={pct} className="h-2" />
      <div className="text-[11px] text-right text-muted-foreground mt-1 tabular-nums">{pct}%</div>
    </div>
  );
}

function ToggleRow({
  label, desc, checked, onChange, icon: Icon,
}: { label: string; desc?: string; checked: boolean; onChange: (v: boolean) => void; icon?: typeof Mail }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2">
      <div className="min-w-0 flex items-center gap-2">
        {Icon && <Icon className="w-4 h-4 text-muted-foreground flex-shrink-0" />}
        <div>
          <div className="text-sm font-medium">{label}</div>
          {desc && <div className="text-[11px] text-muted-foreground">{desc}</div>}
        </div>
      </div>
      <Switch checked={checked} onCheckedChange={onChange} />
    </div>
  );
}
