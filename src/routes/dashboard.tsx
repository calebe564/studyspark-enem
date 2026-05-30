import { createFileRoute, Link, Navigate } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Flame, Zap, Trophy, Target, PlayCircle, Lock, CheckCircle2,
  BookOpen, Calendar, Star, Sparkles, GraduationCap, FileText,
  PenLine, Crown, ChevronRight, Award, TrendingUp, Clock,
} from "lucide-react";
import { useStudyPlan } from "@/hooks/useStudyPlan";
import { useSubscription } from "@/hooks/useSubscription";
import { XpLevelCard } from "@/components/XpLevelCard";
import { RequireAuth } from "@/components/RequireAuth";

// Heavy child cards loaded on demand to reduce TBT on initial dashboard paint.
// SubscriptionCard pulls Stripe utilities; DailyMissions/ReviewsPreview/StreakCard
// each ship their own state machines and localStorage logic.
const SubscriptionCard = lazy(() =>
  import("@/components/SubscriptionCard").then((m) => ({ default: m.SubscriptionCard })),
);
const DailyMissions = lazy(() =>
  import("@/components/DailyMissions").then((m) => ({ default: m.DailyMissions })),
);
const ReviewsPreview = lazy(() =>
  import("@/components/ReviewsPreview").then((m) => ({ default: m.ReviewsPreview })),
);
const StreakCard = lazy(() =>
  import("@/components/StreakCard").then((m) => ({ default: m.StreakCard })),
);

function CardSkeleton({ className = "" }: { className?: string }) {
  return <div className={`rounded-xl bg-muted/40 animate-pulse ${className}`} aria-hidden />;
}

export const Route = createFileRoute("/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard — Norta" },
      { name: "description", content: "Acompanhe seu progresso, missões diárias e plano de estudos." },
    ],
  }),
  component: DashboardRoute,
});

function DashboardRoute() {
  return (
    <RequireAuth>
      <Dashboard />
    </RequireAuth>
  );
}

// Toggle apenas para demo visual de FREE vs PREMIUM (em prod viria do backend)
function Dashboard() {
  const { plan, loaded, completeMission, user } = useStudyPlan();
  const { isPremium } = useSubscription();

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
              <Link to="/diagnostico">Fazer teste</Link>
            </Button>
          </Card>
        </section>
        <Footer />
      </div>
    );
  }

  // Tem plano mas ainda não configurou: força onboarding antes do dashboard
  if (!plan.onboarding) {
    return <Navigate to="/onboarding" replace />;
  }

  const todayMissions = plan.missions.filter((m) => !m.premium);
  const premiumMissions = plan.missions.filter((m) => m.premium);
  const doneCount = plan.missions.filter((m) => m.done).length;
  const progressPct = Math.round((doneCount / plan.missions.length) * 100);
  const xpToNext = 500 - (plan.xp % 500);
  const levelPct = ((plan.xp % 500) / 500) * 100;

  // Aulas, simulados, redação — geradas a partir das áreas
  const aulas = plan.scores.flatMap((s, i) => [
    { id: `a-${s.key}-1`, area: s.name, color: s.color, title: `${s.name} — Fundamentos`, duration: "18 min", premium: false },
    { id: `a-${s.key}-2`, area: s.name, color: s.color, title: `${s.name} — Avançado ENEM`, duration: "32 min", premium: i > 0 },
  ]).slice(0, 6);

  const simulados = [
    { id: "s1", title: "Simulado relâmpago", questions: 15, time: "25 min", premium: false },
    { id: "s2", title: "Simulado por área — Matemática", questions: 45, time: "1h 30", premium: true },
    { id: "s3", title: "Simulado ENEM completo (1º dia)", questions: 90, time: "5h 30", premium: true },
    { id: "s4", title: "Simulado ENEM completo (2º dia)", questions: 90, time: "5h", premium: true },
  ];

  const redacoes = [
    { id: "r1", title: "Tema da semana: IA na educação", status: "Disponível", premium: false },
    { id: "r2", title: "Correção com IA + nota detalhada", status: "Premium", premium: true },
    { id: "r3", title: "Banco de 200 temas ENEM", status: "Premium", premium: true },
  ];

  const ranking = [
    { p: 1, n: "Lucas M.", xp: 8420, lvl: 17 },
    { p: 2, n: "Marina S.", xp: 7910, lvl: 16 },
    { p: 3, n: "Você", xp: plan.xp, lvl: plan.userLevel, you: true },
    { p: 4, n: "Pedro R.", xp: Math.max(0, plan.xp - 200), lvl: Math.max(1, plan.userLevel - 1) },
    { p: 5, n: "Júlia A.", xp: Math.max(0, plan.xp - 480), lvl: Math.max(1, plan.userLevel - 1) },
  ].sort((a, b) => b.xp - a.xp).map((r, i) => ({ ...r, p: i + 1 }));

  return (
    <div className="min-h-screen bg-gradient-mesh">
      <Navbar />
      <main id="main-content">
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-6 md:py-12 space-y-6">
        {/* HERO STATS — editorial */}
        <Card className="p-6 md:p-10 bg-gradient-card border-border/60 relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-glow opacity-60 pointer-events-none" />
          <div className="relative grid md:grid-cols-[1fr_auto] gap-8 items-center">
            <div>
              <span className="section-label mb-4">
                {isPremium ? "Norta · Membro Premium" : "Norta · Plano Free"}
              </span>
              <h1 className="font-display text-3xl md:text-5xl font-light mb-2 leading-tight">
                Olá, <em className="italic-gold">{user?.user_metadata?.display_name || user?.email?.split("@")[0] || "Estudante"}</em>
              </h1>
              <p className="text-muted-foreground font-light mb-6">
                Nível {plan.level} — meta de <span className="text-foreground">{plan.targetScore}</span> pontos no ENEM
              </p>

              <div className="space-y-2 max-w-md">
                <div className="flex justify-between text-[10px] uppercase tracking-[0.3em] text-muted-foreground">
                  <span>Nível {plan.userLevel}</span>
                  <span>{xpToNext} XP até o próximo</span>
                </div>
                <div
                  className="h-px w-full bg-border/60 overflow-hidden"
                  role="progressbar"
                  aria-valuenow={Math.round(levelPct)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={`Progresso do nível ${plan.userLevel}: ${Math.round(levelPct)}% concluído, faltam ${xpToNext} XP para o próximo nível`}
                >
                  <div className="h-full bg-gold transition-all" style={{ width: `${levelPct}%` }} />
                </div>
              </div>
            </div>

            <div
              className="grid grid-cols-3 gap-3"
              role="status"
              aria-live="polite"
              aria-atomic="true"
              aria-label={`Resumo atual: ${plan.streak} dias de ofensiva, ${plan.xp.toLocaleString("pt-BR")} pontos de experiência, nível ${plan.userLevel}`}
            >
              <BigStat icon={Flame} value={plan.streak} label="dias" ariaLabel={`${plan.streak} dias de ofensiva`} />
              <BigStat icon={Zap} value={plan.xp.toLocaleString("pt-BR")} label="XP" ariaLabel={`${plan.xp.toLocaleString("pt-BR")} pontos de experiência`} />
              <BigStat icon={Trophy} value={`Nv ${plan.userLevel}`} label="nível" ariaLabel={`Nível ${plan.userLevel}`} />
            </div>
          </div>
        </Card>

        <div className="grid lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 space-y-5">
            {/* PLANO E ASSINATURA */}
            <Suspense fallback={<CardSkeleton className="h-32" />}>
              <SubscriptionCard />
            </Suspense>

            {/* XP & NÍVEL */}
            <XpLevelCard />

            {/* REVISÕES INTELIGENTES */}
            <Suspense fallback={<CardSkeleton className="h-40" />}>
              <ReviewsPreview />
            </Suspense>

            {/* 1. MISSÕES DIÁRIAS GAMIFICADAS */}
            <Suspense fallback={<CardSkeleton className="h-64" />}>
              <DailyMissions />
            </Suspense>

            {/* 2. AULAS LIBERADAS */}
            <Card className="p-6">
              <SectionHeader icon={GraduationCap} title="Aulas liberadas"
                right={<Link to="/premium" className="text-xs text-primary font-medium flex items-center gap-1">ver todas <ChevronRight className="w-3 h-3" /></Link>} />
              <div className="grid sm:grid-cols-2 gap-3">
                {aulas.map((a) => {
                  const locked = a.premium && !isPremium;
                  return (
                    <div key={a.id} className={`relative p-4 rounded-xl border transition-all hover:shadow-card ${locked ? "opacity-70" : "hover:border-primary/40"}`}>
                      <div className="flex items-center gap-2 mb-2">
                        <span className="w-2 h-2 rounded-full" style={{ background: a.color }} />
                        <span className="text-xs text-muted-foreground">{a.area}</span>
                        {a.premium && <Badge variant="outline" className="ml-auto text-[10px] border-warning/40 text-warning">PREMIUM</Badge>}
                      </div>
                      <div className="font-medium text-sm mb-3">{a.title}</div>
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-muted-foreground flex items-center gap-1"><Clock className="w-3 h-3" /> {a.duration}</span>
                        {locked ? (
                          <Button size="sm" variant="outline" asChild><Link to="/premium"><Lock className="w-3 h-3 mr-1" /> Desbloquear</Link></Button>
                        ) : (
                          <Button size="sm" variant="ghost"><PlayCircle className="w-4 h-4 mr-1" /> Assistir</Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>

            {/* 3. SIMULADOS */}
            <Card className="p-6">
              <SectionHeader icon={FileText} title="Simulados" />
              <div className="space-y-2">
                {simulados.map((s) => {
                  const locked = s.premium && !isPremium;
                  return (
                    <div key={s.id} className={`flex items-center justify-between p-3 rounded-xl border ${locked ? "opacity-75" : "hover:border-primary/30"}`}>
                      <div className="flex items-center gap-3">
                        {locked ? <Lock className="w-5 h-5 text-muted-foreground" /> : <FileText className="w-5 h-5 text-primary" />}
                        <div>
                          <div className="font-medium text-sm flex items-center gap-2">
                            {s.title}
                            {s.premium && <Badge variant="outline" className="text-[10px] border-warning/40 text-warning">PREMIUM</Badge>}
                          </div>
                          <div className="text-xs text-muted-foreground">{s.questions} questões · {s.time}</div>
                        </div>
                      </div>
                      {locked ? (
                        <Button size="sm" variant="outline" asChild><Link to="/premium">Desbloquear</Link></Button>
                      ) : (
                        <Button size="sm">Iniciar</Button>
                      )}
                    </div>
                  );
                })}
              </div>
            </Card>

            {/* 4. REDAÇÃO */}
            <Card className="p-6">
              <SectionHeader icon={PenLine} title="Redação" />
              <div className="space-y-2">
                {redacoes.map((r) => {
                  const locked = r.premium && !isPremium;
                  return (
                    <div key={r.id} className={`flex items-center justify-between p-3 rounded-xl border ${locked ? "opacity-75" : "hover:border-primary/30"}`}>
                      <div className="flex items-center gap-3">
                        {locked ? <Lock className="w-5 h-5 text-muted-foreground" /> : <PenLine className="w-5 h-5 text-primary" />}
                        <div>
                          <div className="font-medium text-sm">{r.title}</div>
                          <div className="text-xs text-muted-foreground">{r.status}</div>
                        </div>
                      </div>
                      {locked ? (
                        <Button size="sm" variant="outline" asChild><Link to="/premium">Desbloquear</Link></Button>
                      ) : (
                        <Button size="sm">Escrever</Button>
                      )}
                    </div>
                  );
                })}
              </div>
            </Card>
          </div>

          {/* SIDEBAR */}
          <div className="space-y-5">
            {/* STREAK */}
            <Suspense fallback={<CardSkeleton className="h-48" />}>
              <StreakCard />
            </Suspense>

            {/* Progresso por área */}
            <Card className="p-6">
              <SectionHeader icon={BookOpen} title="Progresso por área" />
              <div className="space-y-3" role="region" aria-live="polite" aria-label="Progresso por área de conhecimento">
                {plan.scores.map((a) => (
                  <div key={a.key}>
                    <div className="flex justify-between text-sm mb-1.5"><span>{a.name}</span><span className="font-semibold">{a.score}%</span></div>
                    <div
                      className="h-2 rounded-full bg-muted overflow-hidden"
                      role="progressbar"
                      aria-valuenow={a.score}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={`${a.name}: ${a.score}% de domínio`}
                    >
                      <div className="h-full rounded-full transition-all" style={{ width: `${a.score}%`, background: a.color }} />
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            {/* 5. RANKING */}
            <Card className="p-6">
              <SectionHeader icon={Trophy} title="Ranking semanal" />
              <div className="space-y-2">
                {ranking.map((r) => (
                  <div key={r.n} className={`flex items-center justify-between p-2 rounded-lg ${r.you ? "bg-gradient-card border border-primary/30" : ""}`}>
                    <div className="flex items-center gap-3">
                      <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs ${
                        r.p === 1 ? "bg-gold/15 text-gold border border-gold/30" :
                        r.p === 2 ? "bg-muted text-foreground border border-border" :
                        r.p === 3 ? "bg-accent text-gold/80 border border-gold/20" :
                        r.you ? "bg-gold text-primary-foreground" : "bg-muted text-muted-foreground"
                      }`}>{r.p === 1 ? <Award className="w-4 h-4" /> : r.p}</div>
                      <div>
                        <div className="text-sm font-medium">{r.n}</div>
                        <div className="text-[10px] text-muted-foreground">Nv {r.lvl}</div>
                      </div>
                    </div>
                    <span className="text-xs font-semibold flex items-center gap-1">
                      <Zap className="w-3 h-3 text-primary" />{r.xp.toLocaleString("pt-BR")}
                    </span>
                  </div>
                ))}
              </div>
            </Card>

            {/* Conquistas */}
            <Card className="p-6">
              <SectionHeader icon={Star} title="Conquistas" />
              <div className="grid grid-cols-3 gap-2">
                {[
                  { icon: Flame, label: "1º dia", got: true },
                  { icon: Target, label: "Diagnóstico", got: true },
                  { icon: TrendingUp, label: "+100 XP", got: plan.xp >= 100 },
                  { icon: Award, label: "5 dias", got: plan.streak >= 5 },
                  { icon: Crown, label: "Premium", got: isPremium },
                  { icon: Trophy, label: "Top 3", got: false },
                ].map((c) => (
                  <div key={c.label} className={`aspect-square rounded-xl border flex flex-col items-center justify-center gap-1 ${c.got ? "bg-gradient-card border-primary/30" : "opacity-40"}`}>
                    <c.icon className={`w-5 h-5 ${c.got ? "text-primary" : "text-muted-foreground"}`} />
                    <span className="text-[9px] text-center font-medium">{c.label}</span>
                  </div>
                ))}
              </div>
            </Card>

            {!isPremium && (
              <Card className="p-6 bg-gradient-card border border-gold/30 relative overflow-hidden">
                <div className="absolute inset-0 bg-gradient-glow opacity-50 pointer-events-none" />
                <div className="relative">
                  <span className="section-label mb-3">Premium</span>
                  <h3 className="font-display text-xl font-light mb-2">
                    Acesse a <em className="italic-gold">rota completa</em>
                  </h3>
                  <p className="text-sm text-muted-foreground font-light mb-5">
                    Aulas completas, simulados ENEM e correção de redação por IA.
                  </p>
                  <Button className="w-full" asChild>
                    <Link to="/pricing">Ver planos</Link>
                  </Button>
                </div>
              </Card>
            )}
          </div>
        </div>
      </section>
      </main>
      <Footer />
    </div>
  );
}

function BigStat({ icon: Icon, value, label, ariaLabel }: { icon: typeof Flame; value: string | number; label: string; ariaLabel?: string }) {
  return (
    <div className="bg-background/40 backdrop-blur rounded-md p-4 text-center border border-border/60" aria-label={ariaLabel}>
      <Icon className="w-4 h-4 mx-auto mb-2 text-gold" aria-hidden="true" />
      <div className="font-display text-xl font-light leading-tight">{value}</div>
      <div className="text-[9px] uppercase tracking-[0.3em] text-muted-foreground mt-1">{label}</div>
    </div>
  );
}

function SectionHeader({ icon: Icon, title, right }: { icon: typeof Flame; title: string; right?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between mb-5">
      <h3 className="font-display text-xl font-light flex items-center gap-2.5"><Icon className="w-4 h-4 text-gold" /> {title}</h3>
      {right}
    </div>
  );
}

function MissionRow({ m, locked, onStart }: { m: { id: string; title: string; duration: number; xp: number; done?: boolean }; locked?: boolean; onStart: () => void }) {
  return (
    <div className={`flex items-center justify-between p-3 rounded-xl border transition-all ${
      m.done ? "bg-success/5 border-success/20" :
      locked ? "opacity-75" : "hover:border-primary/30"
    }`}>
      <div className="flex items-center gap-3">
        {m.done ? <CheckCircle2 className="w-5 h-5 text-success" /> :
         locked ? <Lock className="w-5 h-5 text-muted-foreground" /> :
         <PlayCircle className="w-5 h-5 text-primary" />}
        <div>
          <div className="font-medium text-sm">{m.title}</div>
          <div className="text-xs text-muted-foreground">{m.duration} min · +{m.xp} XP</div>
        </div>
      </div>
      {m.done ? <span className="text-xs text-success font-semibold">+{m.xp} XP</span> :
       locked ? <Button size="sm" variant="outline" asChild><Link to="/premium">Desbloquear</Link></Button> :
       <Button size="sm" variant="ghost" onClick={onStart}>Iniciar</Button>}
    </div>
  );
}
