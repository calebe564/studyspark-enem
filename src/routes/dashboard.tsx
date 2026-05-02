import { createFileRoute, Link } from "@tanstack/react-router";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Flame, Zap, Trophy, Target, PlayCircle, Lock, CheckCircle2, BookOpen, Calendar, Star, Sparkles } from "lucide-react";
import { useStudyPlan } from "@/hooks/useStudyPlan";

export const Route = createFileRoute("/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard — Bom Estudo Enem" },
      { name: "description", content: "Acompanhe seu progresso, missões diárias e plano de estudos." },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  const { plan, loaded, completeMission } = useStudyPlan();

  if (!loaded) return <div className="min-h-screen" />;

  if (!plan) {
    return (
      <div className="min-h-screen bg-muted/20">
        <Navbar />
        <section className="max-w-2xl mx-auto px-4 py-20 text-center">
          <Card className="p-10">
            <Sparkles className="w-12 h-12 text-primary mx-auto mb-4" />
            <h1 className="text-2xl font-bold mb-3">Vamos criar seu plano primeiro</h1>
            <p className="text-muted-foreground mb-6">Faça o teste de 5 minutos para destravar seu dashboard personalizado.</p>
            <Button size="lg" className="bg-gradient-cta shadow-glow" asChild>
              <Link to="/diagnostico">Fazer teste grátis</Link>
            </Button>
          </Card>
        </section>
        <Footer />
      </div>
    );
  }

  const todayMissions = plan.missions.filter((m) => !m.premium);
  const premiumMissions = plan.missions.filter((m) => m.premium);
  const doneCount = plan.missions.filter((m) => m.done).length;

  return (
    <div className="min-h-screen bg-muted/20">
      <Navbar />
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-8 md:py-12">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl md:text-4xl font-bold">Olá, <span className="text-gradient">Estudante</span> 👋</h1>
            <p className="text-muted-foreground">Nível {plan.level} · Meta: {plan.targetScore} pontos</p>
          </div>
          <div className="flex gap-3 flex-wrap">
            <StatChip icon={Flame} value={String(plan.streak)} label="dias" color="text-warning" />
            <StatChip icon={Zap} value={plan.xp.toLocaleString("pt-BR")} label="XP" color="text-primary" />
            <StatChip icon={Trophy} value={`Nv ${plan.userLevel}`} label="nível" color="text-secondary" />
          </div>
        </div>

        <div className="grid lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 space-y-5">
            {/* Missão de destaque = primeira missão não concluída */}
            {(() => {
              const featured = todayMissions.find((m) => !m.done) ?? todayMissions[0];
              if (!featured) return null;
              return (
                <Card className="p-6 bg-gradient-cta text-white shadow-glow relative overflow-hidden">
                  <div className="absolute inset-0 bg-gradient-glow opacity-40" />
                  <div className="relative">
                    <div className="text-sm opacity-90 mb-1">Missão de hoje</div>
                    <h2 className="font-display font-bold text-2xl mb-3">{featured.title} · {featured.duration} min</h2>
                    <div className="flex items-center gap-2 mb-4 text-sm opacity-90">
                      <Target className="w-4 h-4" /> +{featured.xp} XP ao completar
                    </div>
                    <Button
                      className="bg-white text-primary hover:bg-white/90"
                      disabled={featured.done}
                      onClick={() => completeMission(featured.id)}
                    >
                      {featured.done ? <><CheckCircle2 className="w-5 h-5 mr-1" /> Concluída</> : <><PlayCircle className="w-5 h-5 mr-1" /> Começar agora</>}
                    </Button>
                  </div>
                </Card>
              );
            })()}

            <Card className="p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-bold text-lg flex items-center gap-2"><Calendar className="w-5 h-5 text-primary" /> Missões do dia</h3>
                <span className="text-xs text-muted-foreground">{doneCount} de {plan.missions.length} concluídas</span>
              </div>
              <div className="space-y-2">
                {todayMissions.map((m) => (
                  <div key={m.id} className={`flex items-center justify-between p-3 rounded-xl border transition-all ${m.done ? "bg-success/5 border-success/20" : "border-border hover:border-primary/30"}`}>
                    <div className="flex items-center gap-3">
                      {m.done ? <CheckCircle2 className="w-5 h-5 text-success" /> : <PlayCircle className="w-5 h-5 text-primary" />}
                      <div>
                        <div className="font-medium text-sm">{m.title}</div>
                        <div className="text-xs text-muted-foreground">{m.duration} min · +{m.xp} XP</div>
                      </div>
                    </div>
                    {m.done ? (
                      <span className="text-xs text-success font-semibold">+{m.xp} XP</span>
                    ) : (
                      <Button size="sm" variant="ghost" onClick={() => completeMission(m.id)}>Iniciar</Button>
                    )}
                  </div>
                ))}
                {premiumMissions.map((m) => (
                  <div key={m.id} className="flex items-center justify-between p-3 rounded-xl border border-border opacity-80">
                    <div className="flex items-center gap-3">
                      <Lock className="w-5 h-5 text-muted-foreground" />
                      <div>
                        <div className="font-medium text-sm">{m.title}</div>
                        <div className="text-xs text-muted-foreground">{m.duration} min · +{m.xp} XP</div>
                      </div>
                    </div>
                    <Button size="sm" variant="outline" asChild><Link to="/premium">Desbloquear</Link></Button>
                  </div>
                ))}
              </div>
            </Card>
          </div>

          <div className="space-y-5">
            <Card className="p-6">
              <h3 className="font-bold mb-4 flex items-center gap-2"><BookOpen className="w-5 h-5 text-primary" /> Progresso por área</h3>
              <div className="space-y-3">
                {plan.scores.map((a) => (
                  <div key={a.key}>
                    <div className="flex justify-between text-sm mb-1.5"><span>{a.name}</span><span className="font-semibold">{a.score}%</span></div>
                    <div className="h-2 rounded-full bg-muted overflow-hidden">
                      <div className="h-full rounded-full" style={{ width: `${a.score}%`, background: a.color }} />
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            <Card className="p-6">
              <h3 className="font-bold mb-4 flex items-center gap-2"><Trophy className="w-5 h-5 text-warning" /> Ranking</h3>
              <div className="space-y-2">
                {[
                  { p: 1, n: "Lucas M.", xp: "8.420", you: false },
                  { p: 2, n: "Marina S.", xp: "7.910", you: false },
                  { p: 3, n: "Você", xp: plan.xp.toLocaleString("pt-BR"), you: true },
                ].map((r) => (
                  <div key={r.p} className={`flex items-center justify-between p-2 rounded-lg ${r.you ? "bg-gradient-card border border-primary/30" : ""}`}>
                    <div className="flex items-center gap-3">
                      <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${r.p === 1 ? "bg-warning/20 text-warning" : r.you ? "bg-primary text-primary-foreground" : "bg-muted"}`}>{r.p}</div>
                      <span className="text-sm font-medium">{r.n}</span>
                    </div>
                    <span className="text-xs font-semibold">{r.xp} XP</span>
                  </div>
                ))}
              </div>
            </Card>

            <Card className="p-6 bg-gradient-card border-2 border-primary/20">
              <div className="flex items-start gap-3 mb-3">
                <Star className="w-6 h-6 text-warning shrink-0" />
                <div>
                  <div className="font-bold mb-1">Vire Premium</div>
                  <p className="text-sm text-muted-foreground">Desbloqueie simulados, IA tira-dúvidas e plano completo.</p>
                </div>
              </div>
              <Button className="w-full bg-gradient-cta shadow-glow" asChild>
                <Link to="/premium">Conhecer Premium</Link>
              </Button>
            </Card>
          </div>
        </div>
      </section>
      <Footer />
    </div>
  );
}

function StatChip({ icon: Icon, value, label, color }: { icon: typeof Flame; value: string; label: string; color: string }) {
  return (
    <div className="flex items-center gap-2 px-4 py-2 rounded-2xl bg-card border border-border shadow-card">
      <Icon className={`w-5 h-5 ${color}`} />
      <div><span className="font-bold">{value}</span> <span className="text-xs text-muted-foreground">{label}</span></div>
    </div>
  );
}
