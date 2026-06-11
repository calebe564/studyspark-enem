import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Navbar } from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  Flame, Timer, Target, Calendar, BookOpen, Zap, TrendingUp,
  CheckCircle2, AlertTriangle, Trophy, Brain, FileText, Play
} from "lucide-react";

export const Route = createFileRoute("/sprint-enem")({
  head: () => ({
    meta: [
      { title: "Sprint ENEM — Últimos 30 Dias | Norta Academy" },
      { name: "description", content: "Modo intensivo de preparação final para o ENEM: cronograma extremo, revisões prioritárias e simulados frequentes nos últimos 30 dias." },
      { property: "og:title", content: "Sprint ENEM — Últimos 30 Dias" },
      { property: "og:description", content: "Preparação intensiva final para o ENEM em 30 dias." },
    ],
  }),
  component: SprintEnemPage,
});

const STORAGE = "bomestudo:sprint30:v1";

type DayPlan = {
  day: number;
  phase: "Revisão Massiva" | "Simulados Intensivos" | "Revisão Cirúrgica" | "Recuperação Ativa";
  focus: string;
  tasks: { id: string; label: string; type: "revisao" | "questoes" | "simulado" | "redacao" | "foco"; minutes: number }[];
};

const PHASES: Array<{ range: [number, number]; phase: DayPlan["phase"]; color: string }> = [
  { range: [1, 10], phase: "Revisão Massiva", color: "from-rose-600 to-orange-500" },
  { range: [11, 20], phase: "Simulados Intensivos", color: "from-amber-500 to-yellow-500" },
  { range: [21, 27], phase: "Revisão Cirúrgica", color: "from-fuchsia-600 to-rose-600" },
  { range: [28, 30], phase: "Recuperação Ativa", color: "from-emerald-500 to-cyan-500" },
];

const FOCI = [
  "Matemática — Funções e Estatística",
  "Linguagens — Interpretação e Figuras",
  "Ciências Humanas — Brasil República",
  "Ciências da Natureza — Ecologia e Genética",
  "Redação — Repertório sociocultural",
  "Matemática — Geometria Plana e Espacial",
  "Linguagens — Literatura Brasileira",
  "Humanas — Geopolítica e Globalização",
  "Natureza — Mecânica e Termodinâmica",
  "Redação — Tese e Argumentação",
  "Simulado completo dia 1 (LC + CH)",
  "Correção e revisão de erros — Simulado 1",
  "Simulado completo dia 2 (CN + MT)",
  "Correção e revisão de erros — Simulado 2",
  "Simulado oficial INEP 2023",
  "Correção INEP + redação cronometrada",
  "Simulado oficial INEP 2022",
  "Correção INEP + revisão de fórmulas",
  "Simulado misto — questões 91 a 180",
  "Análise de gabarito + plano fino",
  "Pontos fracos: Matemática (top 5)",
  "Pontos fracos: Ciências da Natureza",
  "Resumos Linguagens + Redação tema atual",
  "Resumos Humanas + atualidades",
  "Flashcards finais — fórmulas e datas",
  "Treino de tempo — 90 questões em 4h",
  "Mapa mental geral + redação modelo",
  "Revisão leve + sono regulado",
  "Checklist do dia da prova + leitura calma",
  "Descanso ativo, hidratação, mental clara",
];

function buildPlan(): DayPlan[] {
  return Array.from({ length: 30 }, (_, i) => {
    const day = i + 1;
    const phase = PHASES.find((p) => day >= p.range[0] && day <= p.range[1])!.phase;
    const focus = FOCI[i];
    const tasks: DayPlan["tasks"] =
      phase === "Revisão Massiva"
        ? [
            { id: `${day}-r`, label: "Revisão guiada do tópico", type: "revisao", minutes: 90 },
            { id: `${day}-q`, label: "30 questões temáticas", type: "questoes", minutes: 60 },
            { id: `${day}-f`, label: "Bloco de foco profundo", type: "foco", minutes: 50 },
          ]
        : phase === "Simulados Intensivos"
        ? [
            { id: `${day}-s`, label: "Simulado cronometrado", type: "simulado", minutes: 270 },
            { id: `${day}-c`, label: "Correção comentada", type: "revisao", minutes: 60 },
            { id: `${day}-rd`, label: "Redação treino", type: "redacao", minutes: 90 },
          ]
        : phase === "Revisão Cirúrgica"
        ? [
            { id: `${day}-r`, label: "Revisão dos erros recorrentes", type: "revisao", minutes: 75 },
            { id: `${day}-q`, label: "20 questões cirúrgicas", type: "questoes", minutes: 45 },
            { id: `${day}-f`, label: "Foco silencioso", type: "foco", minutes: 40 },
          ]
        : [
            { id: `${day}-r`, label: "Leitura leve de resumos", type: "revisao", minutes: 30 },
            { id: `${day}-f`, label: "Respiração e visualização", type: "foco", minutes: 20 },
          ];
    return { day, phase, focus, tasks };
  });
}

function useEnemCountdown() {
  // Default ENEM date: first Sunday of November this year (configurable later)
  const target = useMemo(() => {
    const stored = localStorage.getItem("bomestudo:enem:date");
    if (stored) return new Date(stored);
    const now = new Date();
    const year = now.getMonth() >= 10 ? now.getFullYear() + 1 : now.getFullYear();
    const d = new Date(year, 10, 9, 13, 30, 0); // 9 nov, 13:30
    return d;
  }, []);
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  const diff = Math.max(0, target.getTime() - now.getTime());
  const days = Math.floor(diff / 86400000);
  const hours = Math.floor((diff / 3600000) % 24);
  const minutes = Math.floor((diff / 60000) % 60);
  const seconds = Math.floor((diff / 1000) % 60);
  return { target, days, hours, minutes, seconds };
}

const TASK_ICONS: Record<DayPlan["tasks"][number]["type"], typeof Flame> = {
  revisao: BookOpen,
  questoes: Brain,
  simulado: FileText,
  redacao: FileText,
  foco: Timer,
};

function SprintEnemPage() {
  const plan = useMemo(buildPlan, []);
  const [done, setDone] = useState<Record<string, boolean>>({});
  const [activeDay, setActiveDay] = useState(1);
  const { days, hours, minutes, seconds, target } = useEnemCountdown();

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE);
      if (raw) {
        const parsed = JSON.parse(raw);
        setDone(parsed.done || {});
        setActiveDay(parsed.activeDay || 1);
      }
    } catch {}
  }, []);
  useEffect(() => {
    localStorage.setItem(STORAGE, JSON.stringify({ done, activeDay }));
  }, [done, activeDay]);

  const totalTasks = plan.reduce((a, d) => a + d.tasks.length, 0);
  const doneTasks = Object.values(done).filter(Boolean).length;
  const overallPct = Math.round((doneTasks / totalTasks) * 100);

  const todayPlan = plan[activeDay - 1];
  const todayDone = todayPlan.tasks.filter((t) => done[t.id]).length;
  const todayPct = Math.round((todayDone / todayPlan.tasks.length) * 100);

  const phaseInfo = PHASES.find((p) => activeDay >= p.range[0] && activeDay <= p.range[1])!;

  const toggle = (id: string) => setDone((d) => ({ ...d, [id]: !d[id] }));

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Navbar />

      {/* HERO */}
      <section className="relative overflow-hidden border-b border-border/50">
        <div className="absolute inset-0 bg-gradient-to-br from-rose-600/20 via-orange-500/10 to-background" />
        <div
          className="absolute inset-0 opacity-30"
          style={{
            backgroundImage:
              "radial-gradient(circle at 20% 20%, rgba(244,63,94,0.4), transparent 40%), radial-gradient(circle at 80% 60%, rgba(251,146,60,0.35), transparent 45%)",
          }}
        />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 py-12">
          <div className="flex items-center gap-2 mb-4">
            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded-full bg-rose-500/15 text-rose-400 border border-rose-500/30">
              <Flame className="w-3 h-3" /> Modo Sprint
            </span>
            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded-full bg-orange-500/15 text-orange-400 border border-orange-500/30">
              Intensivo Final
            </span>
          </div>
          <h1 className="font-display text-4xl sm:text-6xl font-black tracking-tight">
            Últimos <span className="text-transparent bg-clip-text bg-gradient-to-r from-rose-500 via-orange-500 to-amber-400">30 Dias</span> para o ENEM
          </h1>
          <p className="mt-3 text-muted-foreground max-w-2xl">
            Cronograma extremo, revisões prioritárias e simulados frequentes. Cada minuto conta — execute o plano e vá para a prova confiante.
          </p>

          {/* Countdown */}
          <div className="mt-8 grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-2xl">
            {[
              { label: "Dias", value: days },
              { label: "Horas", value: hours },
              { label: "Minutos", value: minutes },
              { label: "Segundos", value: seconds },
            ].map((b) => (
              <div
                key={b.label}
                className="rounded-2xl border border-rose-500/30 bg-gradient-to-br from-background/80 to-rose-950/30 backdrop-blur p-4 shadow-[0_0_40px_-15px_rgba(244,63,94,0.6)]"
              >
                <div className="font-display text-4xl sm:text-5xl font-black tabular-nums tracking-tight">
                  {String(b.value).padStart(2, "0")}
                </div>
                <div className="text-[10px] uppercase tracking-widest text-muted-foreground mt-1">
                  {b.label}
                </div>
              </div>
            ))}
          </div>
          <p className="text-xs text-muted-foreground mt-2">
            Prova marcada para {target.toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" })}.
          </p>

          <div className="mt-6 flex flex-wrap gap-3">
            <Button asChild className="bg-gradient-to-r from-rose-600 to-orange-500 hover:opacity-90 shadow-[0_0_30px_-8px_rgba(244,63,94,0.7)]">
              <Link to="/foco">
                <Play className="w-4 h-4 mr-1" /> Iniciar bloco do dia
              </Link>
            </Button>
            <Button variant="outline" asChild>
              <Link to="/simulados">
                <FileText className="w-4 h-4 mr-1" /> Ver simulados
              </Link>
            </Button>
          </div>
        </div>
      </section>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-10 grid lg:grid-cols-3 gap-6">
        {/* LEFT: Today + Calendar */}
        <section className="lg:col-span-2 space-y-6">
          {/* Stats row */}
          <div className="grid sm:grid-cols-3 gap-3">
            <StatCard
              icon={TrendingUp}
              label="Progresso geral"
              value={`${overallPct}%`}
              accent="from-rose-500 to-orange-500"
              detail={`${doneTasks}/${totalTasks} tarefas`}
            />
            <StatCard
              icon={Target}
              label="Meta de hoje"
              value={`${todayPct}%`}
              accent="from-amber-500 to-yellow-400"
              detail={`${todayDone}/${todayPlan.tasks.length} blocos`}
            />
            <StatCard
              icon={Zap}
              label="Fase atual"
              value={`Dia ${activeDay}`}
              accent={phaseInfo.color}
              detail={phaseInfo.phase}
            />
          </div>

          {/* Today plan */}
          <div className="rounded-3xl border border-border/60 bg-card overflow-hidden">
            <div className={`h-1.5 bg-gradient-to-r ${phaseInfo.color}`} />
            <div className="p-6">
              <div className="flex items-center justify-between flex-wrap gap-3">
                <div>
                  <div className="text-xs uppercase tracking-widest text-muted-foreground">
                    Plano do dia · {todayPlan.phase}
                  </div>
                  <h2 className="font-display text-2xl font-bold mt-1">
                    Dia {todayPlan.day} — {todayPlan.focus}
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={activeDay <= 1}
                    onClick={() => setActiveDay((d) => Math.max(1, d - 1))}
                  >
                    Anterior
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={activeDay >= 30}
                    onClick={() => setActiveDay((d) => Math.min(30, d + 1))}
                  >
                    Próximo
                  </Button>
                </div>
              </div>

              <div className="mt-4">
                <Progress value={todayPct} className="h-2" />
              </div>

              <ul className="mt-5 space-y-2">
                {todayPlan.tasks.map((t) => {
                  const Icon = TASK_ICONS[t.type];
                  const isDone = !!done[t.id];
                  return (
                    <li
                      key={t.id}
                      className={`flex items-center gap-3 rounded-xl border p-3 transition ${
                        isDone
                          ? "border-emerald-500/40 bg-emerald-500/5"
                          : "border-border/60 bg-muted/30 hover:bg-muted/60"
                      }`}
                    >
                      <button
                        onClick={() => toggle(t.id)}
                        className={`w-9 h-9 rounded-lg flex items-center justify-center border transition ${
                          isDone
                            ? "bg-emerald-500 border-emerald-500 text-white"
                            : "border-border/60 text-muted-foreground hover:text-foreground"
                        }`}
                        aria-label="Marcar concluído"
                      >
                        {isDone ? <CheckCircle2 className="w-5 h-5" /> : <Icon className="w-5 h-5" />}
                      </button>
                      <div className="flex-1 min-w-0">
                        <div className={`font-medium ${isDone ? "line-through text-muted-foreground" : ""}`}>
                          {t.label}
                        </div>
                        <div className="text-xs text-muted-foreground capitalize">{t.type} · {t.minutes} min</div>
                      </div>
                      <Button size="sm" variant="ghost" asChild>
                        <Link to={t.type === "simulado" ? "/simulados" : t.type === "redacao" ? "/redacao" : t.type === "questoes" ? "/dashboard" : t.type === "foco" ? "/foco" : "/revisoes"}>
                          Ir
                        </Link>
                      </Button>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>

          {/* Calendar grid */}
          <div className="rounded-3xl border border-border/60 bg-card p-6">
            <div className="flex items-center gap-2 mb-4">
              <Calendar className="w-5 h-5 text-rose-500" />
              <h3 className="font-display text-xl font-bold">Cronograma de 30 dias</h3>
            </div>
            <div className="grid grid-cols-5 sm:grid-cols-6 lg:grid-cols-10 gap-2">
              {plan.map((d) => {
                const taskDoneCount = d.tasks.filter((t) => done[t.id]).length;
                const completed = taskDoneCount === d.tasks.length;
                const partial = taskDoneCount > 0 && !completed;
                const isActive = activeDay === d.day;
                const phase = PHASES.find((p) => d.day >= p.range[0] && d.day <= p.range[1])!;
                return (
                  <button
                    key={d.day}
                    onClick={() => setActiveDay(d.day)}
                    className={`relative aspect-square rounded-xl border text-sm font-bold flex items-center justify-center transition overflow-hidden ${
                      isActive
                        ? "border-rose-500 ring-2 ring-rose-500/40"
                        : completed
                        ? "border-emerald-500/40 bg-emerald-500/10"
                        : partial
                        ? "border-amber-500/40 bg-amber-500/10"
                        : "border-border/60 hover:bg-muted/40"
                    }`}
                  >
                    <div className={`absolute top-0 inset-x-0 h-1 bg-gradient-to-r ${phase.color}`} />
                    <span>{d.day}</span>
                    {completed && <CheckCircle2 className="absolute bottom-1 right-1 w-3 h-3 text-emerald-500" />}
                  </button>
                );
              })}
            </div>
            <div className="mt-4 flex flex-wrap gap-3 text-xs text-muted-foreground">
              {PHASES.map((p) => (
                <span key={p.phase} className="inline-flex items-center gap-1.5">
                  <span className={`w-3 h-1.5 rounded-full bg-gradient-to-r ${p.color}`} />
                  {p.phase} · dias {p.range[0]}–{p.range[1]}
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* RIGHT: Priorities & motivation */}
        <aside className="space-y-6">
          <div className="rounded-3xl border border-rose-500/30 bg-gradient-to-br from-rose-950/30 to-background p-6">
            <div className="flex items-center gap-2 mb-3">
              <AlertTriangle className="w-5 h-5 text-rose-500" />
              <h3 className="font-display text-lg font-bold">Revisões prioritárias</h3>
            </div>
            <ul className="space-y-3">
              {[
                { label: "Funções e Estatística", pct: 42 },
                { label: "Interpretação de texto", pct: 58 },
                { label: "Ecologia e Genética", pct: 47 },
                { label: "Brasil República", pct: 51 },
                { label: "Termodinâmica", pct: 39 },
              ].map((r) => (
                <li key={r.label}>
                  <div className="flex justify-between text-sm">
                    <span>{r.label}</span>
                    <span className="text-muted-foreground">{r.pct}%</span>
                  </div>
                  <Progress value={r.pct} className="h-1.5 mt-1" />
                </li>
              ))}
            </ul>
            <Button asChild variant="outline" size="sm" className="w-full mt-4 border-rose-500/40">
              <Link to="/revisoes">Abrir revisões</Link>
            </Button>
          </div>

          <div className="rounded-3xl border border-border/60 bg-card p-6">
            <div className="flex items-center gap-2 mb-3">
              <Trophy className="w-5 h-5 text-amber-500" />
              <h3 className="font-display text-lg font-bold">Próximos simulados</h3>
            </div>
            <ul className="space-y-2 text-sm">
              {[
                { d: 11, t: "Simulado Norta Academy #07", k: "LC + CH" },
                { d: 13, t: "Simulado Norta Academy #08", k: "CN + MT" },
                { d: 15, t: "INEP 2023", k: "Oficial" },
                { d: 17, t: "INEP 2022", k: "Oficial" },
                { d: 19, t: "Misto Final", k: "90 questões" },
              ].map((s) => (
                <li key={s.d} className="flex items-center justify-between rounded-lg border border-border/60 p-3">
                  <div>
                    <div className="font-medium">{s.t}</div>
                    <div className="text-xs text-muted-foreground">Dia {s.d} · {s.k}</div>
                  </div>
                  <Button size="sm" variant="ghost" asChild>
                    <Link to="/simulados">Iniciar</Link>
                  </Button>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-3xl border border-border/60 bg-gradient-to-br from-amber-500/10 via-background to-rose-500/10 p-6">
            <div className="flex items-center gap-2 mb-2">
              <Flame className="w-5 h-5 text-orange-500" />
              <h3 className="font-display text-lg font-bold">Mentalidade Sprint</h3>
            </div>
            <p className="text-sm text-muted-foreground">
              "Não é o tempo que falta — é o foco. Em 30 dias você consolida, não aprende do zero. Execute o plano, descanse o suficiente e vá inteiro."
            </p>
            <Button asChild size="sm" className="mt-4 w-full bg-gradient-to-r from-rose-600 to-orange-500">
              <Link to="/foco"><Timer className="w-4 h-4 mr-1" /> Entrar em Modo Foco</Link>
            </Button>
          </div>
        </aside>
      </main>
    </div>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  detail,
  accent,
}: {
  icon: typeof Flame;
  label: string;
  value: string;
  detail: string;
  accent: string;
}) {
  return (
    <div className="relative rounded-2xl border border-border/60 bg-card p-4 overflow-hidden">
      <div className={`absolute -right-6 -top-6 w-24 h-24 rounded-full bg-gradient-to-br ${accent} opacity-20 blur-2xl`} />
      <div className="flex items-center gap-2 text-xs uppercase tracking-widest text-muted-foreground">
        <Icon className="w-4 h-4" /> {label}
      </div>
      <div className="font-display text-3xl font-black mt-2">{value}</div>
      <div className="text-xs text-muted-foreground mt-1">{detail}</div>
    </div>
  );
}
