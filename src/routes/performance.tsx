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
  AreaChart,
  Area,
  RadarChart,
  Radar,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  ResponsiveContainer,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from "recharts";
import {
  TrendingUp,
  TrendingDown,
  Target,
  Trophy,
  Clock,
  Activity,
  CheckCircle2,
  AlertTriangle,
  BarChart3,
  Sparkles,
  Award,
  ArrowUpRight,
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
      { title: "Performance - PROVAZ" },
      {
        name: "description",
        content: "Acompanhe sua evolução com gráficos detalhados de desempenho.",
      },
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

  const evolutionData = useMemo(() => {
    return [...history].reverse().map((h, i) => ({
      name: `Sim ${i + 1}`,
      nota: h.avg,
      meta: 700,
      data: new Date(h.date).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }),
    }));
  }, [history]);

  const areaStats = useMemo(() => {
    if (!hasData) return [];
    const areas = Object.keys(AREA_META) as SimArea[];
    return areas.map((a) => {
      const scores = history
        .map((h) => h.scoresByArea?.[a])
        .filter((v): v is number => typeof v === "number");
      const avgScore = scores.length
        ? Math.round(scores.reduce((s, v) => s + v, 0) / scores.length)
        : 0;
      const rate = Math.round((avgScore / 1000) * 100);
      const trend = scores.length > 1 ? scores[0] - scores[scores.length - 1] : 0;
      return { area: a, label: AREA_META[a].short, rate, trend };
    });
  }, [history, hasData]);

  const strong = [...areaStats].sort((a, b) => b.rate - a.rate).slice(0, 3);
  const weak = [...areaStats].sort((a, b) => a.rate - b.rate).slice(0, 3);

  const radarData = useMemo(() => {
    if (!last) return [];
    return (Object.keys(AREA_META) as SimArea[]).map((a) => ({
      area: AREA_META[a].short,
      atual: Math.round((last.scoresByArea[a] / 1000) * 100),
      meta: 75,
    }));
  }, [last]);

  const currentScore = last?.avg ?? 0;
  const scoreDiff = prev ? last!.avg - prev.avg : 0;
  const totalQuestions = history.reduce((a, h) => a + h.total, 0);
  const avgAccuracy = hasData
    ? Math.round((history.reduce((a, h) => a + h.hits / h.total, 0) / history.length) * 100)
    : 0;

  return (
    <div className="min-h-screen bg-background">
      <Navbar />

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
              <Link to="/simulados">
                <Target className="w-4 h-4 mr-2" /> Novo simulado
              </Link>
            </Button>
          </div>

          {hasData && (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-8">
              <KpiCard
                icon={Award}
                label="Nota TRI atual"
                value={currentScore}
                suffix="/1000"
                trend={scoreDiff}
                tint="from-cyan-500 to-blue-600"
              />
              <KpiCard
                icon={CheckCircle2}
                label="Taxa de acertos"
                value={`${avgAccuracy}%`}
                trend={0}
                tint="from-emerald-500 to-teal-500"
              />
              <KpiCard
                icon={Target}
                label="Questões respondidas"
                value={totalQuestions}
                trend={0}
                tint="from-fuchsia-500 to-purple-600"
              />
              <KpiCard
                icon={Clock}
                label="Simulados feitos"
                value={history.length}
                trend={0}
                tint="from-amber-500 to-orange-500"
              />
            </div>
          )}
        </div>
      </section>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
        {!hasData ? (
          <Card className="p-10 text-center">
            <BarChart3 className="w-12 h-12 mx-auto text-muted-foreground" />
            <p className="mt-4 font-display text-xl font-bold">Ainda não há dados de performance</p>
            <p className="text-sm text-muted-foreground mt-2 max-w-md mx-auto">
              Faça seu primeiro simulado para começar a acompanhar sua evolução real, nota por área
              e histórico de desempenho.
            </p>
            <Button asChild className="mt-5 bg-gradient-cta">
              <Link to="/simulados">Fazer primeiro simulado</Link>
            </Button>
          </Card>
        ) : (
          <>
            <section className="grid lg:grid-cols-3 gap-6">
              <Card className="lg:col-span-2 p-6">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h2 className="font-display text-xl font-bold">Evolução geral</h2>
                    <p className="text-xs text-muted-foreground">Nota TRI por simulado</p>
                  </div>
                  {evolutionData.length > 1 && (
                    <Badge
                      variant="outline"
                      className={cn(
                        scoreDiff >= 0
                          ? "text-emerald-500 border-emerald-500/30"
                          : "text-rose-500 border-rose-500/30",
                      )}
                    >
                      <TrendingUp className="w-3 h-3 mr-1" /> {scoreDiff >= 0 ? "+" : ""}
                      {scoreDiff} pts
                    </Badge>
                  )}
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
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="hsl(var(--border))"
                        opacity={0.3}
                      />
                      <XAxis dataKey="name" stroke="hsl(var(--muted-foreground))" fontSize={11} />
                      <YAxis
                        stroke="hsl(var(--muted-foreground))"
                        fontSize={11}
                        domain={[0, 1000]}
                      />
                      <Tooltip
                        contentStyle={{
                          background: "hsl(var(--card))",
                          border: "1px solid hsl(var(--border))",
                          borderRadius: 8,
                          fontSize: 12,
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="meta"
                        stroke="var(--chart-3)"
                        strokeDasharray="4 4"
                        fill="transparent"
                      />
                      <Area
                        type="monotone"
                        dataKey="nota"
                        stroke="var(--chart-1)"
                        strokeWidth={3}
                        fill="url(#evoGrad)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </Card>

              <Card className="p-6">
                <h2 className="font-display text-xl font-bold mb-1">Áreas ENEM</h2>
                <p className="text-xs text-muted-foreground mb-4">
                  % de proficiência (último simulado)
                </p>
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <RadarChart data={radarData}>
                      <PolarGrid stroke="hsl(var(--border))" />
                      <PolarAngleAxis
                        dataKey="area"
                        tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }}
                      />
                      <PolarRadiusAxis
                        domain={[0, 100]}
                        tick={{ fontSize: 10 }}
                        stroke="hsl(var(--border))"
                      />
                      <Radar
                        name="Atual"
                        dataKey="atual"
                        stroke="var(--chart-1)"
                        fill="var(--chart-1)"
                        fillOpacity={0.4}
                        strokeWidth={2}
                      />
                      <Radar
                        name="Meta"
                        dataKey="meta"
                        stroke="var(--chart-3)"
                        fill="transparent"
                        strokeDasharray="4 4"
                        strokeWidth={1.5}
                      />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                    </RadarChart>
                  </ResponsiveContainer>
                </div>
              </Card>
            </section>

            <Tabs defaultValue="areas">
              <TabsList>
                <TabsTrigger value="areas">
                  <BarChart3 className="w-4 h-4 mr-2" />
                  Por área
                </TabsTrigger>
                <TabsTrigger value="strengths">
                  <Sparkles className="w-4 h-4 mr-2" />
                  Pontos fortes & fracos
                </TabsTrigger>
                <TabsTrigger value="history">
                  <Award className="w-4 h-4 mr-2" />
                  Histórico
                </TabsTrigger>
              </TabsList>

              <TabsContent value="areas" className="mt-6">
                <Card className="p-6">
                  <h2 className="font-display text-xl font-bold mb-4">Desempenho médio por área</h2>
                  <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    {areaStats.map((s) => (
                      <div
                        key={s.area}
                        className="p-3 rounded-lg bg-muted/30 border border-border/50"
                      >
                        <p className="text-xs text-muted-foreground">{s.label}</p>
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
                        <p className="text-xs text-muted-foreground">
                          Continue mandando bem nessas áreas
                        </p>
                      </div>
                    </div>
                    <div className="space-y-3">
                      {strong.map((s, i) => (
                        <div
                          key={s.area}
                          className="flex items-center gap-3 p-3 rounded-lg bg-emerald-500/5 border border-emerald-500/20"
                        >
                          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center text-white font-bold text-sm">
                            {i + 1}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-semibold truncate">{s.label}</p>
                          </div>
                          <p className="font-display text-2xl font-bold text-emerald-500">
                            {s.rate}%
                          </p>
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
                        <p className="text-xs text-muted-foreground">
                          Foco aqui para evoluir mais rápido
                        </p>
                      </div>
                    </div>
                    <div className="space-y-3">
                      {weak.map((s, i) => (
                        <div
                          key={s.area}
                          className="flex items-center gap-3 p-3 rounded-lg bg-rose-500/5 border border-rose-500/20"
                        >
                          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-rose-400 to-red-500 flex items-center justify-center text-white font-bold text-sm">
                            {i + 1}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-semibold truncate">{s.label}</p>
                          </div>
                          <p className="font-display text-2xl font-bold text-rose-500">{s.rate}%</p>
                        </div>
                      ))}
                    </div>
                    <Button asChild variant="outline" size="sm" className="w-full mt-4">
                      <Link to="/revisoes">
                        Reforçar agora
                        <ArrowUpRight className="w-3 h-3 ml-auto" />
                      </Link>
                    </Button>
                  </Card>
                </div>
              </TabsContent>

              <TabsContent value="history" className="mt-6">
                <Card className="p-6">
                  <h2 className="font-display text-xl font-bold mb-4">Histórico de simulados</h2>
                  <div className="space-y-3">
                    {history.map((h, i) => (
                      <div
                        key={i}
                        className="flex items-center justify-between gap-3 p-4 rounded-xl bg-muted/30 border border-border/50"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-11 h-11 rounded-xl bg-gradient-cta flex items-center justify-center shadow-glow flex-shrink-0">
                            <Award className="w-5 h-5 text-white" />
                          </div>
                          <div className="min-w-0">
                            <p className="font-display font-bold text-lg">{h.avg} pts</p>
                            <p className="text-xs text-muted-foreground">
                              {new Date(h.date).toLocaleDateString("pt-BR")} · {h.hits}/{h.total}{" "}
                              acertos · {Math.round(h.duration / 60)}min
                            </p>
                          </div>
                        </div>
                        <div className="hidden md:flex gap-1.5 text-[10px]">
                          {(Object.keys(AREA_META) as SimArea[]).map((a) => (
                            <div
                              key={a}
                              className="px-2 py-1 rounded bg-background border border-border/50"
                            >
                              <span className={AREA_META[a].tint}>
                                {AREA_META[a].short.slice(0, 3)}
                              </span>
                              <span className="font-bold ml-1">{h.scoresByArea[a]}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              </TabsContent>
            </Tabs>
          </>
        )}
      </main>
    </div>
  );
}

function KpiCard({
  icon: Icon,
  label,
  value,
  suffix,
  trend,
  tint,
}: {
  icon: any;
  label: string;
  value: any;
  suffix?: string;
  trend: number;
  tint: string;
}) {
  return (
    <Card className="p-4 relative overflow-hidden">
      <div
        className={`absolute -top-10 -right-10 w-28 h-28 rounded-full bg-gradient-to-br ${tint} opacity-20 blur-2xl`}
      />
      <div className="relative">
        <div className="flex items-start justify-between">
          <div
            className={`w-9 h-9 rounded-lg bg-gradient-to-br ${tint} flex items-center justify-center shadow-md`}
          >
            <Icon className="w-4 h-4 text-white" />
          </div>
          {trend !== 0 && (
            <span
              className={cn(
                "text-xs font-bold flex items-center gap-0.5",
                trend > 0 ? "text-emerald-500" : "text-rose-500",
              )}
            >
              {trend > 0 ? (
                <TrendingUp className="w-3 h-3" />
              ) : (
                <TrendingDown className="w-3 h-3" />
              )}
              {trend > 0 ? "+" : ""}
              {trend}
            </span>
          )}
        </div>
        <p className="text-xs text-muted-foreground mt-3">{label}</p>
        <p className="font-display text-2xl font-bold mt-0.5">
          {value}
          <span className="text-sm font-normal text-muted-foreground">{suffix}</span>
        </p>
      </div>
    </Card>
  );
}
