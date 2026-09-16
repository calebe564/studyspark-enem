import { createFileRoute, Link, Navigate } from "@tanstack/react-router";
import { useRoles } from "@/hooks/useRoles";
import { defaultDashboardFor } from "@/lib/roles";
import { lazy, Suspense } from "react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { StudentSidebarLayout } from "@/components/layouts/StudentSidebarLayout";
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
  Calculator,
  Languages,
  Landmark,
  Atom,
  Radio,
  ChevronRight,
} from "lucide-react";
import zuriDashboardIcon from "@/assets/zuri-hero-icon.png";
import { useStudyPlan } from "@/hooks/useStudyPlan";
import { useSubscription } from "@/hooks/useSubscription";
import { XpLevelCard } from "@/components/XpLevelCard";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { listLessons, type LessonLive } from "@/lib/lives.functions";

const AREA_ICON: Record<string, typeof Calculator> = {
  matematica: Calculator,
  linguagens: Languages,
  humanas: Landmark,
  natureza: Atom,
};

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
  const fetchUpcomingLives = useServerFn(listLessons);
  const { data: upcomingLivesData } = useQuery({
    queryKey: ["dashboard-upcoming-lives"],
    queryFn: () => fetchUpcomingLives({ data: { scope: "upcoming" } }),
    enabled: !!plan,
  });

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
  const weakestArea = [...plan.scores].sort((a, b) => a.score - b.score)[0] ?? null;
  // A consulta vem em ordem decrescente: reordenamos para mostrar as aulas
  // MAIS PRÓXIMAS e descartamos horários que já passaram.
  const nowMs = Date.now();
  const upcomingLives = [...(upcomingLivesData ?? [])]
    .filter(
      (l: LessonLive) =>
        !l.scheduled_at || new Date(l.scheduled_at).getTime() >= nowMs - 2 * 60 * 60 * 1000,
    )
    .sort(
      (a: LessonLive, b: LessonLive) =>
        new Date(a.scheduled_at ?? 0).getTime() - new Date(b.scheduled_at ?? 0).getTime(),
    )
    .slice(0, 3);

  return (
    <StudentSidebarLayout>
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

          {/* CONTINUE ESTUDANDO - foco na área mais fraca real do plano */}
          {weakestArea && (
            <Card className="p-0 overflow-hidden bg-[#0f0b2e] text-white border-0">
              <div className="grid md:grid-cols-[1fr_auto] items-center gap-4 p-6 md:p-8">
                <div>
                  <p className="text-xs uppercase tracking-widest text-white/50 mb-1">
                    Continue estudando
                  </p>
                  <h2 className="font-marketing text-2xl md:text-3xl uppercase italic mb-1">
                    {weakestArea.name}
                  </h2>
                  <p className="text-sm text-white/70 mb-4 max-w-md">{weakestArea.topic}</p>
                  <Button asChild className="bg-gradient-cta shadow-glow">
                    <Link to="/revisoes">
                      <PlayCircle className="w-4 h-4 mr-2" /> Continuar trilha
                    </Link>
                  </Button>
                  <div className="mt-5 max-w-sm">
                    <div className="flex justify-between text-xs text-white/60 mb-1.5">
                      <span>Progresso da trilha</span>
                      <span>{weakestArea.score}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-white/15 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-cta"
                        style={{ width: `${weakestArea.score}%` }}
                      />
                    </div>
                  </div>
                </div>
                <img
                  src={zuriDashboardIcon}
                  alt="Zuri"
                  className="hidden md:block w-40 lg:w-48 h-auto opacity-95 justify-self-end"
                />
              </div>
            </Card>
          )}

          {/* MINHAS DISCIPLINAS - grade real, mesmo dado usado abaixo em "Progresso por área" */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-semibold text-lg">Minhas disciplinas</h2>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {plan.scores.map((a) => {
                const Icon = AREA_ICON[a.key] ?? BookOpen;
                return (
                  <Card key={a.key} className="p-4">
                    <div
                      className="w-9 h-9 rounded-lg flex items-center justify-center mb-3"
                      style={{ background: `${a.color}22`, color: a.color }}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <p className="font-semibold text-sm">{a.name}</p>
                    <p className="text-2xl font-display font-bold mt-1">{a.score}%</p>
                    <p className="text-xs text-muted-foreground">Progresso</p>
                    <div className="h-1.5 rounded-full bg-muted overflow-hidden mt-2">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${a.score}%`, background: a.color }}
                      />
                    </div>
                  </Card>
                );
              })}
            </div>
          </div>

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

              {/* PRÓXIMAS AULAS AO VIVO - dado real (lessons_live) */}
              {upcomingLives.length > 0 && (
                <Card className="p-6">
                  <div className="flex items-center justify-between mb-4">
                    <SectionHeader icon={Radio} title="Próximas aulas ao vivo" />
                    <Link to="/lives" className="text-sm text-primary hover:underline">
                      Ver todas
                    </Link>
                  </div>
                  <div className="space-y-3">
                    {upcomingLives.map((l: LessonLive) => (
                      <div
                        key={l.id}
                        className="flex items-center justify-between gap-3 py-2 border-b last:border-0"
                      >
                        <div className="min-w-0">
                          <p className="font-medium text-sm truncate">{l.title}</p>
                          <p className="text-xs text-muted-foreground">
                            {new Date(l.scheduled_at).toLocaleString("pt-BR", {
                              day: "2-digit",
                              month: "2-digit",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </p>
                        </div>
                        <Button size="sm" variant="outline" asChild className="shrink-0">
                          <Link to="/lives/$id" params={{ id: l.id }}>
                            {l.status === "live" ? "Entrar na aula" : "Ver detalhes"}
                          </Link>
                        </Button>
                      </div>
                    ))}
                  </div>
                </Card>
              )}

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

              {/* 3. SIMULADOS - já funciona de verdade */}
              <Card className="p-6">
                <SectionHeader icon={FileText} title="Simulados" />
                <p className="text-sm text-muted-foreground mb-4">
                  Simulados no padrão ENEM, com correção e nota estimada na hora.
                </p>
                <Button asChild className="bg-gradient-cta shadow-glow">
                  <Link to="/simulados">
                    <FileText className="w-4 h-4 mr-2" /> Fazer simulado
                  </Link>
                </Button>
              </Card>

              {/* 4. REDAÇÃO - já funciona de verdade */}
              <Card className="p-6">
                <SectionHeader icon={PenLine} title="Redação" />
                <p className="text-sm text-muted-foreground mb-4">
                  Escreva sua redação e receba correção com IA na mesma hora.
                </p>
                <Button asChild className="bg-gradient-cta shadow-glow">
                  <Link to="/redacao">
                    <PenLine className="w-4 h-4 mr-2" /> Escrever redação
                  </Link>
                </Button>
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
    </StudentSidebarLayout>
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
