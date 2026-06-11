import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo } from "react";
import {
  Rocket, BookOpen, Target, RefreshCw, Trophy,
  Lock, CheckCircle2, Sparkles, Flag, MapPin,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { useStudyPlan } from "@/hooks/useStudyPlan";

export const Route = createFileRoute("/roadmap")({
  component: RoadmapPage,
  head: () => ({
    meta: [
      { title: "Roadmap da Aprovação | Norta Academy" },
      { name: "description", content: "Sua jornada visual até a aprovação no ENEM, com checkpoints, metas e desbloqueios." },
    ],
  }),
});

type Stage = {
  id: string;
  title: string;
  subtitle: string;
  icon: typeof Rocket;
  gradient: string;
  glow: string;
  requiredXp: number;
  goals: string[];
  unlocks: string[];
};

const STAGES: Stage[] = [
  {
    id: "inicio",
    title: "Início",
    subtitle: "Diagnóstico e primeiros passos",
    icon: Rocket,
    gradient: "from-slate-400 to-slate-600",
    glow: "shadow-slate-500/40",
    requiredXp: 0,
    goals: ["Fazer diagnóstico inicial", "Definir meta de pontuação", "Concluir primeira aula"],
    unlocks: ["Plano de estudo personalizado", "Acesso à IA tutora"],
  },
  {
    id: "evolucao",
    title: "Evolução",
    subtitle: "Construção da base sólida",
    icon: BookOpen,
    gradient: "from-blue-500 to-cyan-500",
    glow: "shadow-blue-500/40",
    requiredXp: 1500,
    goals: ["7 dias de streak", "100 questões resolvidas", "Concluir 10 aulas"],
    unlocks: ["Missões diárias", "Revisão espaçada"],
  },
  {
    id: "simulados",
    title: "Simulados",
    subtitle: "Hora de testar o conhecimento",
    icon: Target,
    gradient: "from-purple-500 to-fuchsia-500",
    glow: "shadow-purple-500/40",
    requiredXp: 4000,
    goals: ["Completar 1º simulado", "Acertar > 60%", "Enviar primeira redação"],
    unlocks: ["Simulados Elite", "Correção detalhada"],
  },
  {
    id: "revisao",
    title: "Revisão Final",
    subtitle: "Refinamento e pontos fracos",
    icon: RefreshCw,
    gradient: "from-amber-500 via-orange-500 to-red-500",
    glow: "shadow-orange-500/50",
    requiredXp: 8000,
    goals: ["Zerar revisões pendentes", "3 simulados completos", "Nota redação > 800"],
    unlocks: ["Mentoria de véspera", "Resumos premium"],
  },
  {
    id: "aprovacao",
    title: "Aprovação",
    subtitle: "Você chegou ao topo",
    icon: Trophy,
    gradient: "from-yellow-400 via-amber-500 to-yellow-600",
    glow: "shadow-yellow-500/60",
    requiredXp: 15000,
    goals: ["Manter consistência", "Simular dia da prova", "Confiança no auge"],
    unlocks: ["Status Mestre ENEM", "Certificado de jornada"],
  },
];

function RoadmapPage() {
  const { plan } = useStudyPlan();
  const xp = plan?.xp ?? 0;

  const { currentIdx, nextStage, progressToNext } = useMemo(() => {
    let idx = 0;
    for (let i = 0; i < STAGES.length; i++) {
      if (xp >= STAGES[i].requiredXp) idx = i;
    }
    const next = STAGES[idx + 1] ?? null;
    const base = STAGES[idx].requiredXp;
    const target = next?.requiredXp ?? base;
    const pct = next ? Math.min(100, Math.round(((xp - base) / (target - base)) * 100)) : 100;
    return { currentIdx: idx, nextStage: next, progressToNext: pct };
  }, [xp]);

  const overallPct = Math.min(100, Math.round((xp / STAGES[STAGES.length - 1].requiredXp) * 100));

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-10">
        {/* Hero */}
        <section className="relative overflow-hidden rounded-3xl border border-border/60 p-8 md:p-10 bg-gradient-to-br from-primary/15 via-fuchsia-500/10 to-amber-500/10">
          <div className="absolute -top-20 -right-20 w-72 h-72 rounded-full bg-primary/20 blur-3xl" />
          <div className="absolute -bottom-20 -left-20 w-72 h-72 rounded-full bg-fuchsia-500/20 blur-3xl" />
          <div className="relative">
            <Badge className="bg-background/60 backdrop-blur text-foreground border border-border">
              <MapPin className="w-3.5 h-3.5 mr-1" /> Sua jornada
            </Badge>
            <h1 className="font-display text-4xl md:text-5xl font-bold mt-4">
              Roadmap da <span className="text-gradient">Aprovação</span>
            </h1>
            <p className="text-muted-foreground mt-3 max-w-2xl">
              Cada etapa te aproxima do seu objetivo. Veja onde você está, o que vem a seguir e o que será desbloqueado.
            </p>

            <div className="mt-8 grid md:grid-cols-3 gap-4">
              <Card className="p-5 bg-background/70 backdrop-blur border-border/60">
                <div className="text-xs text-muted-foreground uppercase tracking-wider">Etapa atual</div>
                <div className="font-display font-bold text-2xl mt-1">{STAGES[currentIdx].title}</div>
                <div className="text-sm text-muted-foreground">{STAGES[currentIdx].subtitle}</div>
              </Card>
              <Card className="p-5 bg-background/70 backdrop-blur border-border/60">
                <div className="text-xs text-muted-foreground uppercase tracking-wider">XP acumulado</div>
                <div className="font-display font-bold text-2xl mt-1">{xp.toLocaleString("pt-BR")} XP</div>
                <Progress value={overallPct} className="mt-2 h-2" />
                <div className="text-xs text-muted-foreground mt-1">{overallPct}% da jornada total</div>
              </Card>
              <Card className="p-5 bg-background/70 backdrop-blur border-border/60">
                <div className="text-xs text-muted-foreground uppercase tracking-wider">Próximo checkpoint</div>
                <div className="font-display font-bold text-2xl mt-1">{nextStage?.title ?? "Concluído!"}</div>
                {nextStage && (
                  <>
                    <Progress value={progressToNext} className="mt-2 h-2" />
                    <div className="text-xs text-muted-foreground mt-1">
                      Faltam {(nextStage.requiredXp - xp).toLocaleString("pt-BR")} XP
                    </div>
                  </>
                )}
              </Card>
            </div>
          </div>
        </section>

        {/* Roadmap path */}
        <section className="relative">
          {/* Vertical connector line */}
          <div className="absolute left-8 md:left-1/2 top-4 bottom-4 w-1 bg-gradient-to-b from-primary/40 via-fuchsia-500/40 to-amber-500/40 md:-translate-x-1/2 rounded-full" />

          <div className="space-y-10">
            {STAGES.map((stage, i) => {
              const Icon = stage.icon;
              const status: "done" | "current" | "locked" =
                i < currentIdx ? "done" : i === currentIdx ? "current" : "locked";
              const sideLeft = i % 2 === 0;

              return (
                <div key={stage.id} className="relative">
                  {/* Node */}
                  <div className="absolute left-8 md:left-1/2 top-6 -translate-x-1/2 z-10">
                    <div
                      className={`w-16 h-16 rounded-2xl flex items-center justify-center border-2 ${
                        status === "locked"
                          ? "bg-muted border-border text-muted-foreground"
                          : `bg-gradient-to-br ${stage.gradient} border-white/20 text-white shadow-xl ${stage.glow}`
                      } ${status === "current" ? "animate-pulse" : ""}`}
                    >
                      {status === "locked" ? (
                        <Lock className="w-6 h-6" />
                      ) : status === "done" ? (
                        <CheckCircle2 className="w-7 h-7" />
                      ) : (
                        <Icon className="w-7 h-7" />
                      )}
                    </div>
                    {status === "current" && (
                      <div className="absolute -top-2 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-primary text-primary-foreground text-[10px] font-bold whitespace-nowrap shadow-glow">
                        VOCÊ ESTÁ AQUI
                      </div>
                    )}
                  </div>

                  {/* Card */}
                  <div
                    className={`pl-24 md:pl-0 md:grid md:grid-cols-2 md:gap-12 ${
                      sideLeft ? "" : "md:[&>*:first-child]:order-2"
                    }`}
                  >
                    <div className={sideLeft ? "md:pr-12 md:text-right" : "md:pl-12"}>
                      <Card
                        className={`p-6 transition-all hover:scale-[1.02] ${
                          status === "locked"
                            ? "opacity-60 border-dashed"
                            : "border-border/60"
                        } ${status === "current" ? `ring-2 ring-primary ${stage.glow} shadow-2xl` : ""}`}
                      >
                        <div className={`flex items-center gap-2 mb-2 ${sideLeft ? "md:justify-end" : ""}`}>
                          <Badge variant="outline" className="text-[10px]">
                            ETAPA {i + 1}
                          </Badge>
                          {status === "done" && (
                            <Badge className="bg-emerald-500 text-white text-[10px]">CONCLUÍDA</Badge>
                          )}
                          {status === "current" && (
                            <Badge className="bg-primary text-primary-foreground text-[10px]">EM PROGRESSO</Badge>
                          )}
                        </div>
                        <h3 className="font-display text-2xl font-bold">{stage.title}</h3>
                        <p className="text-sm text-muted-foreground mt-1">{stage.subtitle}</p>

                        <div className={`mt-4 space-y-2 ${sideLeft ? "md:text-right" : ""}`}>
                          <div className="text-xs uppercase tracking-wider text-muted-foreground flex items-center gap-1.5"
                               style={sideLeft ? { justifyContent: "flex-end" } : {}}>
                            <Flag className="w-3 h-3" /> Metas
                          </div>
                          <ul className="space-y-1">
                            {stage.goals.map((g) => (
                              <li key={g} className="text-sm flex items-start gap-2"
                                  style={sideLeft ? { flexDirection: "row-reverse" } : {}}>
                                <CheckCircle2
                                  className={`w-4 h-4 mt-0.5 flex-shrink-0 ${
                                    status === "done" ? "text-emerald-500" : "text-muted-foreground/50"
                                  }`}
                                />
                                <span>{g}</span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div className={`mt-4 pt-4 border-t border-border/40 ${sideLeft ? "md:text-right" : ""}`}>
                          <div className="text-xs uppercase tracking-wider text-muted-foreground flex items-center gap-1.5"
                               style={sideLeft ? { justifyContent: "flex-end" } : {}}>
                            <Sparkles className="w-3 h-3" /> Desbloqueios
                          </div>
                          <div className={`flex flex-wrap gap-1.5 mt-2 ${sideLeft ? "md:justify-end" : ""}`}>
                            {stage.unlocks.map((u) => (
                              <Badge key={u} variant="secondary" className="text-[10px]">
                                {u}
                              </Badge>
                            ))}
                          </div>
                        </div>

                        {stage.requiredXp > 0 && (
                          <div className={`mt-4 text-xs text-muted-foreground ${sideLeft ? "md:text-right" : ""}`}>
                            Requisito: {stage.requiredXp.toLocaleString("pt-BR")} XP
                          </div>
                        )}
                      </Card>
                    </div>
                    <div className="hidden md:block" />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* CTA */}
        <Card className="p-8 text-center bg-gradient-to-br from-primary/10 via-fuchsia-500/10 to-amber-500/10 border-border/60">
          <Trophy className="w-12 h-12 mx-auto text-amber-500 mb-3" />
          <h2 className="font-display text-2xl font-bold">Continue evoluindo</h2>
          <p className="text-muted-foreground mt-2 max-w-xl mx-auto">
            Cada questão, aula e revisão te aproxima do próximo checkpoint. A aprovação é a soma de pequenos passos consistentes.
          </p>
          <div className="flex justify-center gap-3 mt-5 flex-wrap">
            <Button asChild className="bg-gradient-cta shadow-glow">
              <Link to="/dashboard">Continuar estudando</Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/conquistas">Ver conquistas</Link>
            </Button>
          </div>
        </Card>
      </main>
    </div>
  );
}
