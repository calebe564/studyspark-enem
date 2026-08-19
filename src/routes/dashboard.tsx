import { createFileRoute, Link, Navigate } from "@tanstack/react-router";
import { useRoles } from "@/hooks/useRoles";
import { defaultDashboardFor } from "@/lib/roles";
import { lazy, Suspense } from "react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Flame,
  Zap,
  Trophy,
  Target,
  PlayCircle,
  Lock,
  CheckCircle2,
  BookOpen,
  Star,
  Sparkles,
  GraduationCap,
  FileText,
  PenLine,
  Crown,
  Award,
  TrendingUp,
  Hourglass,
} from "lucide-react";
import { useStudyPlan } from "@/hooks/useStudyPlan";
import { useSubscription } from "@/hooks/useSubscription";
import { XpLevelCard } from "@/components/XpLevelCard";
import { ProtectedRoute } from "@/components/ProtectedRoute";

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
const LessonsFeed = lazy(() =>
  import("@/components/LessonsFeed").then((m) => ({ default: m.LessonsFeed })),
);

function CardSkeleton({ className = "" }: { className?: string }) {
  return <div className={`rounded-xl bg-muted/40 animate-pulse ${className}`} aria-hidden />;
}

export const Route = createFileRoute("/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard - PROVAZ" },
      {
        name: "description",
        content: "Acompanhe seu progresso, missões diárias e plano de estudos.",
      },
    ],
  }),
  component: DashboardRoute,
});

function DashboardRoute() {
  // Aluno é o único papel que vê este painel. Admin/super_admin/moderator/teacher
  // são redirecionados ao próprio dashboard mesmo quando também possuem o papel
  // `student` (o que é o caso do Super Admin Founder).
  const { primary, hasAnyRole, loading } = useRoles();
  if (!loading && hasAnyRole(["super_admin", "admin", "moderator", "teacher"])) {
    return <Navigate to={defaultDashboardFor(primary)} replace />;
  }
  return (
    <ProtectedRoute allow={["student"]}>
      <Dashboard />
    </ProtectedRoute>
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
            <p className="text-muted-foreground mb-6">
              Faça o teste de 5 minutos para destravar seu dashboard personalizado.
            </p>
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

  return (
    <div className="min-h-screen bg-muted/20">
      <Navbar />
      <main id="main-content">
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-6 md:py-10 space-y-6">
          {/* HERO STATS */}
          <Card className="p-6 md:p-8 bg-gradient-cta text-white shadow-glow relative overflow-hidden">
            <div className="absolute inset-0 bg-gradient-glow opacity-40" />
            <div className="relative grid md:grid-cols-[1fr_auto] gap-6 items-center">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <Badge className="bg-white/20 text-white border-white/30 backdrop-blur">
                    {isPremium ? (
                      <>
                        <Crown className="w-3 h-3 mr-1" /> PREMIUM
                      </>
                    ) : (
                      "PLANO FREE"
                    )}
                  </Badge>
                </div>
                <h1 className="text-2xl md:text-4xl font-display font-bold mb-1">
                  Olá,{" "}
                  {
                    (user?.user_metadata?.display_name || user?.email?.split("@")[0] || "Estudante")
                      .trim()
                      .split(/\s+/)[0]
                  }{" "}
                  👋
                </h1>
                <p className="opacity-90 mb-4">
                  Nível {plan.level} · meta {plan.targetScore} pts no ENEM
                </p>

                <div className="space-y-2 max-w-md">
                  <div className="flex justify-between text-xs opacity-90">
                    <span>Nível {plan.userLevel}</span>
                    <span>{xpToNext} XP até o próximo</span>
                  </div>
                  <div
                    className="h-3 rounded-full bg-white/20 overflow-hidden"
                    role="progressbar"
                    aria-valuenow={Math.round(levelPct)}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={`Progresso do nível ${plan.userLevel}: ${Math.round(levelPct)}% concluído, faltam ${xpToNext} XP para o próximo nível`}
                  >
                    <div
                      className="h-full bg-white rounded-full transition-all"
                      style={{ width: `${levelPct}%` }}
                    />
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
                <BigStat
                  icon={Flame}
                  value={plan.streak}
                  label="dias"
                  ariaLabel={`${plan.streak} dias de ofensiva`}
                />
                <BigStat
                  icon={Zap}
                  value={plan.xp.toLocaleString("pt-BR")}
                  label="XP"
                  ariaLabel={`${plan.xp.toLocaleString("pt-BR")} pontos de experiência`}
                />
                <BigStat
                  icon={Trophy}
                  value={`Nv ${plan.userLevel}`}
                  label="nível"
                  ariaLabel={`Nível ${plan.userLevel}`}
                />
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

              {/* 2. AULAS - feed real, organizado por nivelamento (diagnóstico) */}
              <Card className="p-6">
                <SectionHeader icon={GraduationCap} title="Aulas" />
                <Suspense fallback={<CardSkeleton className="h-40" />}>
                  <LessonsFeed ComingSoonView={ComingSoon} />
                </Suspense>
              </Card>

              {/* 3. SIMULADOS - em breve */}
              <Card className="p-6">
                <SectionHeader icon={FileText} title="Simulados" />
                <ComingSoon
                  icon={FileText}
                  title="Simulados chegando em breve"
                  description="Os simulados no padrão ENEM estão em preparação. Enquanto isso, use suas missões diárias e revisões para manter o ritmo."
                />
              </Card>

              {/* 4. REDAÇÃO - em breve */}
              <Card className="p-6">
                <SectionHeader icon={PenLine} title="Redação" />
                <ComingSoon
                  icon={PenLine}
                  title="Redação chegando em breve"
                  description="O módulo de temas e correção de redação ainda está sendo finalizado. Avisaremos assim que estiver liberado."
                />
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
                <div
                  className="space-y-3"
                  role="region"
                  aria-live="polite"
                  aria-label="Progresso por área de conhecimento"
                >
                  {plan.scores.map((a) => (
                    <div key={a.key}>
                      <div className="flex justify-between text-sm mb-1.5">
                        <span>{a.name}</span>
                        <span className="font-semibold">{a.score}%</span>
                      </div>
                      <div
                        className="h-2 rounded-full bg-muted overflow-hidden"
                        role="progressbar"
                        aria-valuenow={a.score}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-label={`${a.name}: ${a.score}% de domínio`}
                      >
                        <div
                          className="h-full rounded-full transition-all"
                          style={{ width: `${a.score}%`, background: a.color }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </Card>

              {/* 5. SEU XP */}
              <Card className="p-6">
                <SectionHeader icon={Trophy} title="Seu XP" />
                <div className="space-y-3">
                  <div className="flex items-end justify-between">
                    <span className="text-3xl font-display font-bold flex items-center gap-2">
                      <Zap className="w-6 h-6 text-primary" />
                      {plan.xp.toLocaleString("pt-BR")}
                    </span>
                    <span className="text-xs text-muted-foreground">Nível {plan.userLevel}</span>
                  </div>
                  <div
                    className="h-2 rounded-full bg-muted overflow-hidden"
                    role="progressbar"
                    aria-valuenow={Math.round(levelPct)}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={`Progresso do nível ${plan.userLevel}: ${Math.round(levelPct)}% concluído`}
                  >
                    <div
                      className="h-full bg-gradient-cta rounded-full transition-all"
                      style={{ width: `${levelPct}%` }}
                    />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Faltam {xpToNext} XP para o nível {plan.userLevel + 1}. Complete missões para
                    avançar.
                  </p>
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
                    <div
                      key={c.label}
                      className={`aspect-square rounded-xl border flex flex-col items-center justify-center gap-1 ${c.got ? "bg-gradient-card border-primary/30" : "opacity-40"}`}
                    >
                      <c.icon
                        className={`w-5 h-5 ${c.got ? "text-primary" : "text-muted-foreground"}`}
                      />
                      <span className="text-[9px] text-center font-medium">{c.label}</span>
                    </div>
                  ))}
                </div>
              </Card>

              {!isPremium && (
                <Card className="p-6 bg-gradient-card border-2 border-primary/20">
                  <div className="flex items-start gap-3 mb-3">
                    <Crown className="w-6 h-6 text-warning shrink-0" />
                    <div>
                      <div className="font-bold mb-1">Vire Premium</div>
                      <p className="text-sm text-muted-foreground">
                        Desbloqueie todas as aulas, simulados ENEM e correção de redação por IA.
                      </p>
                    </div>
                  </div>
                  <Button className="w-full bg-gradient-cta shadow-glow" asChild>
                    <Link to="/pricing">Ver planos</Link>
                  </Button>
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

function ComingSoon({
  icon: Icon,
  title,
  description,
}: {
  icon: typeof Flame;
  title: string;
  description: string;
}) {
  return (
    <div className="rounded-xl border border-dashed bg-muted/30 p-6 text-center">
      <div className="w-11 h-11 rounded-full bg-muted flex items-center justify-center mx-auto mb-3">
        <Icon className="w-5 h-5 text-muted-foreground" aria-hidden="true" />
      </div>
      <div className="font-semibold text-sm mb-1 flex items-center justify-center gap-1.5">
        <Hourglass className="w-3.5 h-3.5 text-muted-foreground" aria-hidden="true" />
        {title}
      </div>
      <p className="text-xs text-muted-foreground max-w-sm mx-auto">{description}</p>
    </div>
  );
}

function BigStat({
  icon: Icon,
  value,
  label,
  ariaLabel,
}: {
  icon: typeof Flame;
  value: string | number;
  label: string;
  ariaLabel?: string;
}) {
  return (
    <div
      className="bg-white/15 backdrop-blur rounded-2xl p-3 text-center border border-white/20"
      aria-label={ariaLabel}
    >
      <Icon className="w-5 h-5 mx-auto mb-1" aria-hidden="true" />
      <div className="font-bold text-lg leading-tight">{value}</div>
      <div className="text-[10px] uppercase tracking-wide opacity-80">{label}</div>
    </div>
  );
}

function SectionHeader({
  icon: Icon,
  title,
  right,
}: {
  icon: typeof Flame;
  title: string;
  right?: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between mb-4">
      <h3 className="font-bold text-lg flex items-center gap-2">
        <Icon className="w-5 h-5 text-primary" /> {title}
      </h3>
      {right}
    </div>
  );
}

function MissionRow({
  m,
  locked,
  onStart,
}: {
  m: { id: string; title: string; duration: number; xp: number; done?: boolean };
  locked?: boolean;
  onStart: () => void;
}) {
  return (
    <div
      className={`flex items-center justify-between p-3 rounded-xl border transition-all ${
        m.done
          ? "bg-success/5 border-success/20"
          : locked
            ? "opacity-75"
            : "hover:border-primary/30"
      }`}
    >
      <div className="flex items-center gap-3">
        {m.done ? (
          <CheckCircle2 className="w-5 h-5 text-success" />
        ) : locked ? (
          <Lock className="w-5 h-5 text-muted-foreground" />
        ) : (
          <PlayCircle className="w-5 h-5 text-primary" />
        )}
        <div>
          <div className="font-medium text-sm">{m.title}</div>
          <div className="text-xs text-muted-foreground">
            {m.duration} min · +{m.xp} XP
          </div>
        </div>
      </div>
      {m.done ? (
        <span className="text-xs text-success font-semibold">+{m.xp} XP</span>
      ) : locked ? (
        <Button size="sm" variant="outline" asChild>
          <Link to="/premium">Desbloquear</Link>
        </Button>
      ) : (
        <Button size="sm" variant="ghost" onClick={onStart}>
          Iniciar
        </Button>
      )}
    </div>
  );
}
