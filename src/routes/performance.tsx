import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Navbar } from "@/components/Navbar";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AREA_META, SimArea } from "@/lib/simulado";
import {
  AreaChart, Area, BarChart, Bar, RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
  ComposedChart, Line, ResponsiveContainer, XAxis, YAxis, Tooltip, CartesianGrid, Legend,
} from "recharts";
import {
  TrendingUp, TrendingDown, Target, Trophy, Flame, Clock, Activity, Zap,
  CheckCircle2, AlertTriangle, BarChart3, Sparkles, Award, BookOpen, Calendar, ArrowUpRight,
} from "lucide-react";
import { cn } from "@/lib/utils";

type SimResult = {
  date: number;
  duration: number;
  answers: Record<string, string>;
  scoresByArea: Record<SimArea, number>;
  avg: number;
  hits: number;
  total: number;
};

export const Route = createFileRoute("/performance")({
  component: PerformancePage,
  head: () => ({
    meta: [
      { title: "Performance — PROVAZ" },
      { name: "description", content: "Acompanhe sua evolução com gráficos detalhados de desempenho." },
    ],
  }),
});

function PerformancePage() {
  const [history, setHistory] = useState<SimResult[]>([]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("bomestudo:simulados:history:v1");
      if (raw) setHistory(JSON.parse(raw));
    } catch {}
  }, []);

  const hasData = history.length > 0;
  const last = history[0];
  const prev = history[1];

  // ====== Mock weekly study data ======
  const weeklyData = useMemo(() => {
    const days = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
    return days.map((d, i) => ({
      day: d,
      questoes: [42, 58, 30, 71, 65, 88, 45][i],
      horas: [1.5, 2.2, 1.0, 2.8, 2.5, 3.5, 1.8][i],
      acertos: [70, 78, 65, 82, 80, 85, 72][i],
    }));
  }, []);

  // ====== Subject performance (mock + based on last result if available) ======
  const subjectStats = useMemo(() => [
    { subject: "Matemática", area: "matematica" as SimArea, hits: 78, total: 100, trend: +8 },
    { subject: "Português", area: "linguagens" as SimArea, hits: 85, total: 100, trend: +3 },
    { subject: "Física", area: "natureza" as SimArea, hits: 62, total: 100, trend: -4 },
    { subject: "Química", area: "natureza" as SimArea, hits: 71, total: 100, trend: +5 },
    { subject: "Biologia", area: "natureza" as SimArea, hits: 80, total: 100, trend: +6 },
    { subject: "História", area: "humanas" as SimArea, hits: 74, total: 100, trend: +2 },
    { subject: "Geografia", area: "humanas" as SimArea, hits: 68, total: 100, trend: -2 },
    { subject: "Filosofia", area: "humanas" as SimArea, hits: 55, total: 100, trend: -8 },
  ].map((s) => ({ ...s, rate: Math.round((s.hits / s.total) * 100) })), []);

  const strong = [...subjectStats].sort((a, b) => b.rate - a.rate).slice(0, 3);
  const weak = [...subjectStats].sort((a, b) => a.rate - b.rate).slice(0, 3);

  // ====== Evolution chart data ======
  const evolutionData = useMemo(() => {
    if (history.length === 0) {
      // mock baseline
      return [
        { name: "Sim 1", nota: 480, meta: 700 },
        { name: "Sim 2", nota: 532, meta: 700 },
        { name: "Sim 3", nota: 575, meta: 700 },
        { name: "Sim 4", nota: 610, meta: 700 },
        { name: "Sim 5", nota: 658, meta: 700 },
        { name: "Sim 6", nota: 685, meta: 700 },
      ];
    }
    return [...history].reverse().map((h, i) => ({
      name: `Sim ${i + 1}`,
      nota: h.avg,
      meta: 700,
      data: new Date(h.date).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }),
    }));
  }, [history]);

  // Radar by area
  const radarData = useMemo(() => {
    const base = last?.scoresByArea ?? { linguagens: 620, humanas: 580, natureza: 540, matematica: 690 };
    return (Object.keys(AREA_META) as SimArea[]).map((a) => ({
      area: AREA_META[a].short,
      atual: Math.round((base[a] / 1000) * 100),
      meta: 75,
    }));
  }, [last]);

  // KPIs
  const totalHours = weeklyData.reduce((a, d) => a + d.horas, 0);
  const totalQuestions = weeklyData.reduce((a, d) => a + d.questoes, 0);
  const avgAccuracy = Math.round(weeklyData.reduce((a, d) => a + d.acertos, 0) / weeklyData.length);
  const currentScore = last?.avg ?? 658;
  const scoreDiff = prev ? last!.avg - prev.avg : 27;

  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      {/* HERO */}
      <section className="relative overflow-hidden border-b border-border/50">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,_color-mix(in_oklab,var(--chart-1)_18%,transparent),_transparent_60%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_bottom_right,_color-mix(in_oklab,var(--chart-2)_12%,transparent),_transparent_60%)]" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 py-10">
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div>
              <Badge className="bg-gradient-to-r from-cyan-500 to-blue-600 text-white border-0 mb-3">
                <Activity className="w-3 h-3 mr-1" /> Painel de Performance
              </Badge>
              <h1 className="font-display text-3xl md:text-4xl font-bold leading-tight">
                Sua evolução, <span className="text-gradient">em tempo real.</span>
              </h1>
              <p className="text-muted-foreground mt-2 max-w-xl text-sm">
                Visualize cada métrica que importa: acertos, evolução, áreas fortes e fracas.
              </p>
            </div>
            <Button asChild className="bg-gradient-cta shadow-glow">
              <Link to="/simulados"><Target className="w-4 h-4 mr-2" /> Novo simulado</Link>
            </Button>
          </div>

          {/* KPI cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-8">
            <KpiCard
              icon={Award} label="Nota TRI atual" value={currentScore} suffix="/1000"
              trend={scoreDiff} tint="from-cyan-500 to-blue-600"
            />
            <KpiCard
              icon={CheckCircle2} label="Taxa de acertos" value={`${avgAccuracy}%`}
              trend={4} tint="from-emerald-500 to-teal-500"
            />
            <KpiCard
              icon={BookOpen} label="Questões/semana" value={totalQuestions}
              trend={12} tint="from-fuchsia-500 to-purple-600"
            />
            <KpiCard
              icon={Clock} label="Horas estudadas" value={`${totalHours.toFixed(1)}h`}
              trend={8} tint="from-amber-500 to-orange-500"
            />
          </div>
        </div>
      </section>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
        {/* Evolution + Radar */}
        <section className="grid lg:grid-cols-3 gap-6">
          <Card className="lg:col-span-2 p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="font-display text-xl font-bold">Evolução geral</h2>
                <p className="text-xs text-muted-foreground">Nota TRI por simulado</p>
              </div>
              <Badge variant="outline" className="text-emerald-500 border-emerald-500/30">
                <TrendingUp className="w-3 h-3 mr-1" /> +{scoreDiff} pts
              </Badge>
            </div>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={evolutionData}>
                  <defs>
                    <linearGradient id="evoGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.4} />
                      <stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.3} />
                  <XAxis dataKey="name" stroke="hsl(var(--muted-foreground))" fontSize={11} />
                  <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} domain={[300, 1000]} />
                  <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} />
                  <Area type="monotone" dataKey="meta" stroke="var(--chart-3)" strokeDasharray="4 4" fill="transparent" />
                  <Area type="monotone" dataKey="nota" stroke="var(--chart-1)" strokeWidth={3} fill="url(#evoGrad)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card className="p-6">
            <h2 className="font-display text-xl font-bold mb-1">Áreas ENEM</h2>
            <p className="text-xs text-muted-foreground mb-4">% de proficiência</p>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={radarData}>
                  <PolarGrid stroke="hsl(var(--border))" />
                  <PolarAngleAxis dataKey="area" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} />
                  <PolarRadiusAxis domain={[0, 100]} tick={{ fontSize: 10 }} stroke="hsl(var(--border))" />
                  <Radar name="Atual" dataKey="atual" stroke="var(--chart-1)" fill="var(--chart-1)" fillOpacity={0.4} strokeWidth={2} />
                  <Radar name="Meta" dataKey="meta" stroke="var(--chart-3)" fill="transparent" strokeDasharray="4 4" strokeWidth={1.5} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </section>

        {/* Weekly progress */}
        <section className="grid lg:grid-cols-3 gap-6">
          <Card className="lg:col-span-2 p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="font-display text-xl font-bold">Progresso semanal</h2>
                <p className="text-xs text-muted-foreground">Questões resolvidas por dia</p>
              </div>
              <div className="flex gap-3 text-xs">
                <span className="flex items-center gap-1.5"><div className="w-2.5 h-2.5 rounded-sm bg-primary" />Questões</span>
                <span className="flex items-center gap-1.5"><div className="w-2.5 h-2.5 rounded-sm bg-[var(--chart-2)]" />Acerto %</span>
              </div>
            </div>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={weeklyData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.3} />
                  <XAxis dataKey="day" stroke="hsl(var(--muted-foreground))" fontSize={11} />
                  <YAxis yAxisId="l" stroke="hsl(var(--muted-foreground))" fontSize={11} />
                  <YAxis yAxisId="r" orientation="right" stroke="hsl(var(--muted-foreground))" fontSize={11} domain={[0, 100]} />
                  <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} />
                  <Bar yAxisId="l" dataKey="questoes" fill="var(--chart-1)" radius={[6, 6, 0, 0]} />
                  <Line yAxisId="r" type="monotone" dataKey="acertos" stroke="var(--chart-2)" strokeWidth={2} dot={{ r: 4 }} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card className="p-6 bg-gradient-to-br from-primary/5 via-card to-[color-mix(in_oklab,var(--chart-2)_10%,transparent)]">
            <h2 className="font-display text-xl font-bold mb-4">Resumo da semana</h2>
            <div className="space-y-4">
              <SummaryRow icon={BookOpen} label="Questões" value={totalQuestions} tint="text-fuchsia-500" />
              <SummaryRow icon={Clock} label="Horas estudadas" value={`${totalHours.toFixed(1)}h`} tint="text-amber-500" />
              <SummaryRow icon={CheckCircle2} label="Taxa média" value={`${avgAccuracy}%`} tint="text-emerald-500" />
              <SummaryRow icon={Flame} label="Sequência" value="7 dias" tint="text-orange-500" />
            </div>
            <div className="mt-5 pt-5 border-t border-border/50">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs text-muted-foreground">Meta semanal</span>
                <span className="text-xs font-semibold">{totalQuestions}/350</span>
              </div>
              <Progress value={(totalQuestions / 350) * 100} className="h-2" />
            </div>
          </Card>
        </section>

        {/* Subjects + Strong/Weak */}
        <Tabs defaultValue="subjects">
          <TabsList>
            <TabsTrigger value="subjects"><BarChart3 className="w-4 h-4 mr-2" />Por matéria</TabsTrigger>
            <TabsTrigger value="strengths"><Sparkles className="w-4 h-4 mr-2" />Pontos fortes & fracos</TabsTrigger>
            <TabsTrigger value="history"><Calendar className="w-4 h-4 mr-2" />Histórico</TabsTrigger>
          </TabsList>

          <TabsContent value="subjects" className="mt-6">
            <Card className="p-6">
              <h2 className="font-display text-xl font-bold mb-4">Desempenho por matéria</h2>
              <div className="h-80">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={subjectStats} layout="vertical" margin={{ left: 30 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.3} horizontal={false} />
                    <XAxis type="number" domain={[0, 100]} stroke="hsl(var(--muted-foreground))" fontSize={11} />
                    <YAxis type="category" dataKey="subject" stroke="hsl(var(--muted-foreground))" fontSize={11} width={80} />
                    <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} />
                    <Bar dataKey="rate" fill="var(--chart-1)" radius={[0, 6, 6, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="mt-6 grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {subjectStats.map((s) => (
                  <div key={s.subject} className="p-3 rounded-lg bg-muted/30 border border-border/50">
                    <div className="flex items-center justify-between">
                      <p className="text-xs text-muted-foreground">{AREA_META[s.area].short}</p>
                      <span className={cn(
                        "text-xs font-semibold flex items-center gap-0.5",
                        s.trend > 0 ? "text-emerald-500" : "text-rose-500"
                      )}>
                        {s.trend > 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                        {Math.abs(s.trend)}%
                      </span>
                    </div>
                    <p className="font-semibold text-sm mt-0.5">{s.subject}</p>
                    <div className="flex items-baseline gap-1 mt-1">
                      <p className="font-display text-xl font-bold">{s.rate}</p>
                      <p className="text-xs text-muted-foreground">%</p>
                    </div>
                    <Progress value={s.rate} className="h-1.5 mt-2" />
                  </div>
                ))}
              </div>
            </Card>
          </TabsContent>

          <TabsContent value="strengths" className="mt-6">
            <div className="grid md:grid-cols-2 gap-6">
              <Card className="p-6 border-emerald-500/30">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-9 h-9 rounded-lg bg-emerald-500/15 flex items-center justify-center">
                    <Trophy className="w-5 h-5 text-emerald-500" />
                  </div>
                  <div>
                    <h2 className="font-display text-lg font-bold">Pontos fortes</h2>
                    <p className="text-xs text-muted-foreground">Continue mandando bem nessas matérias</p>
                  </div>
                </div>
                <div className="space-y-3">
                  {strong.map((s, i) => (
                    <div key={s.subject} className="flex items-center gap-3 p-3 rounded-lg bg-emerald-500/5 border border-emerald-500/20">
                      <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center text-white font-bold text-sm">
                        {i + 1}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold truncate">{s.subject}</p>
                        <p className="text-xs text-muted-foreground">{AREA_META[s.area].short}</p>
                      </div>
                      <p className="font-display text-2xl font-bold text-emerald-500">{s.rate}%</p>
                    </div>
                  ))}
                </div>
              </Card>

              <Card className="p-6 border-rose-500/30">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-9 h-9 rounded-lg bg-rose-500/15 flex items-center justify-center">
                    <AlertTriangle className="w-5 h-5 text-rose-500" />
                  </div>
                  <div>
                    <h2 className="font-display text-lg font-bold">Pontos fracos</h2>
                    <p className="text-xs text-muted-foreground">Foco aqui para evoluir mais rápido</p>
                  </div>
                </div>
                <div className="space-y-3">
                  {weak.map((s, i) => (
                    <div key={s.subject} className="flex items-center gap-3 p-3 rounded-lg bg-rose-500/5 border border-rose-500/20">
                      <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-rose-400 to-red-500 flex items-center justify-center text-white font-bold text-sm">
                        {i + 1}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold truncate">{s.subject}</p>
                        <p className="text-xs text-muted-foreground">{AREA_META[s.area].short}</p>
                      </div>
                      <p className="font-display text-2xl font-bold text-rose-500">{s.rate}%</p>
                    </div>
                  ))}
                </div>
                <Button asChild variant="outline" size="sm" className="w-full mt-4">
                  <Link to="/revisoes">
                    <Zap className="w-4 h-4 mr-2" /> Reforçar agora
                    <ArrowUpRight className="w-3 h-3 ml-auto" />
                  </Link>
                </Button>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="history" className="mt-6">
            <Card className="p-6">
              <h2 className="font-display text-xl font-bold mb-4">Histórico de simulados</h2>
              {hasData ? (
                <div className="space-y-3">
                  {history.map((h, i) => (
                    <div key={i} className="flex items-center justify-between gap-3 p-4 rounded-xl bg-muted/30 border border-border/50">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-11 h-11 rounded-xl bg-gradient-cta flex items-center justify-center shadow-glow flex-shrink-0">
                          <Award className="w-5 h-5 text-white" />
                        </div>
                        <div className="min-w-0">
                          <p className="font-display font-bold text-lg">{h.avg} pts</p>
                          <p className="text-xs text-muted-foreground">
                            {new Date(h.date).toLocaleDateString("pt-BR")} · {h.hits}/{h.total} acertos · {Math.round(h.duration / 60)}min
                          </p>
                        </div>
                      </div>
                      <div className="hidden md:flex gap-1.5 text-[10px]">
                        {(Object.keys(AREA_META) as SimArea[]).map((a) => (
                          <div key={a} className="px-2 py-1 rounded bg-background border border-border/50">
                            <span className={AREA_META[a].tint}>{AREA_META[a].short.slice(0, 3)}</span>
                            <span className="font-bold ml-1">{h.scoresByArea[a]}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-10">
                  <BarChart3 className="w-12 h-12 mx-auto text-muted-foreground" />
                  <p className="mt-3 font-semibold">Nenhum simulado realizado</p>
                  <Button asChild className="mt-4 bg-gradient-cta">
                    <Link to="/simulados">Fazer primeiro simulado</Link>
                  </Button>
                </div>
              )}
            </Card>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}

function KpiCard({
  icon: Icon, label, value, suffix, trend, tint,
}: { icon: any; label: string; value: any; suffix?: string; trend: number; tint: string }) {
  return (
    <Card className="p-4 relative overflow-hidden">
      <div className={`absolute -top-10 -right-10 w-28 h-28 rounded-full bg-gradient-to-br ${tint} opacity-20 blur-2xl`} />
      <div className="relative">
        <div className="flex items-start justify-between">
          <div className={`w-9 h-9 rounded-lg bg-gradient-to-br ${tint} flex items-center justify-center shadow-md`}>
            <Icon className="w-4 h-4 text-white" />
          </div>
          <span className={cn(
            "text-xs font-bold flex items-center gap-0.5",
            trend > 0 ? "text-emerald-500" : "text-rose-500"
          )}>
            {trend > 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
            {trend > 0 ? "+" : ""}{trend}{typeof trend === "number" && Math.abs(trend) < 100 ? "%" : ""}
          </span>
        </div>
        <p className="text-xs text-muted-foreground mt-3">{label}</p>
        <p className="font-display text-2xl font-bold mt-0.5">
          {value}<span className="text-sm font-normal text-muted-foreground">{suffix}</span>
        </p>
      </div>
    </Card>
  );
}

function SummaryRow({ icon: Icon, label, value, tint }: any) {
  return (
    <div className="flex items-center gap-3">
      <div className={cn("w-9 h-9 rounded-lg bg-muted/50 flex items-center justify-center", tint)}>
        <Icon className="w-4 h-4" />
      </div>
      <div className="flex-1 flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="font-display font-bold">{value}</p>
      </div>
    </div>
  );
}
