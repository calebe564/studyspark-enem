import { createFileRoute, Link, Navigate } from "@tanstack/react-router";
import { useEffect, useState, useRef, lazy, Suspense } from "react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/hooks/useAuth";
import { useSubscription } from "@/hooks/useSubscription";
import { trackFunnelStep } from "@/lib/analytics";
import {
  ArrowRight, CheckCircle2, Flame, Zap, Award, Lock, Trophy,
  Brain, ClipboardList, Sparkles, Repeat, Target as TargetIcon,
} from "lucide-react";

const PremiumUpsellModal = lazy(() =>
  import("@/components/PremiumUpsellModal").then((m) => ({ default: m.PremiumUpsellModal }))
);

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Norta — Você sabe para onde vai." },
      { name: "description", content: "Plataforma editorial de preparação para o ENEM. Diagnóstico, plano personalizado, simulados e gamificação — em uma experiência sóbria, premium e focada no que importa." },
      { property: "og:title", content: "Norta — Você sabe para onde vai." },
      { property: "og:description", content: "Estude. Evolua. Passe. Plataforma editorial de preparação para o ENEM." },
    ],
  }),
  component: Landing,
});

const HERO_PHOTO =
  "https://images.unsplash.com/photo-1523240795612-9a054b0db644?w=1600&q=80";
const PHOTO_A =
  "https://images.unsplash.com/photo-1523240795612-9a054b0db644?w=900&q=80";
const PHOTO_B =
  "https://images.unsplash.com/photo-1522202176988-66273c2fd55f?w=900&q=80";

function Landing() {
  const { user, loading: authLoading } = useAuth();
  const { isActive, loading: subLoading } = useSubscription();
  const [showUpsell, setShowUpsell] = useState(false);

  useEffect(() => {
    if (!authLoading && !user) {
      trackFunnelStep("landing_view", { context: "geral", source: "landing" });
    }
  }, [authLoading, user]);

  useEffect(() => {
    if (authLoading || subLoading) return;
    if (user && !isActive) {
      const t = setTimeout(() => setShowUpsell(true), 500);
      return () => clearTimeout(t);
    }
    setShowUpsell(false);
  }, [user, authLoading, subLoading, isActive]);

  if (!authLoading && user) {
    return <Navigate to="/dashboard" replace />;
  }

  const isLoadingStatus = authLoading || (!!user && subLoading);

  return (
    <div className="min-h-screen pb-24 sm:pb-0">
      <Navbar />
      <main id="main-content">
        <StatusBanner loading={isLoadingStatus} user={user} isActive={isActive} />
        <Hero />
        <StatsBar />
        <RankingSection />
        <BadgesSection />
        <MissionsSection />
        <TestimonialsSection />
        <FinalCTA />
      </main>
      <Footer />
      <StickyDiagnosticCTA />
      {showUpsell && (
        <Suspense fallback={null}>
          <PremiumUpsellModal open={showUpsell} onClose={() => setShowUpsell(false)} />
        </Suspense>
      )}
    </div>
  );
}

/* ---------------- STATUS BANNER ---------------- */
function StatusBanner({
  loading, user, isActive,
}: { loading: boolean; user: unknown; isActive: boolean }) {
  if (!loading && !user) return null;
  return (
    <section
      aria-label="Status da sua conta"
      aria-busy={loading || undefined}
      aria-live="polite"
      className="border-b border-border bg-[var(--background-2)]"
    >
      <div className="max-w-7xl mx-auto px-6 py-3 flex items-center justify-between gap-4 min-h-[52px]">
        {loading ? (
          <>
            <div className="flex items-center gap-3 min-w-0">
              <Skeleton className="w-8 h-8 rounded-full shrink-0" />
              <div className="space-y-1.5 min-w-0">
                <Skeleton className="h-3.5 w-32 sm:w-44" />
                <Skeleton className="h-3 w-20 sm:w-28" />
              </div>
            </div>
            <Skeleton className="h-8 w-24 rounded-md hidden sm:block" />
          </>
        ) : (
          <>
            <div className="flex items-center gap-2 text-xs uppercase tracking-[0.2em]">
              <CheckCircle2 className="w-3.5 h-3.5 text-[var(--gold)] shrink-0" aria-hidden="true" />
              <span className="text-muted-foreground">
                {isActive ? "Plano " : ""}
                {isActive && <strong className="text-[var(--gold)] font-normal">Norta Elite ativo</strong>}
                {!isActive && <strong className="text-foreground font-normal">Plano gratuito</strong>}
              </span>
            </div>
            {!isActive && (
              <Button size="sm" variant="outline" asChild className="shrink-0">
                <Link to="/pricing">Ver planos</Link>
              </Button>
            )}
          </>
        )}
      </div>
    </section>
  );
}

/* ---------------- STICKY CTA ---------------- */
function StickyDiagnosticCTA() {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > 320);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return (
    <div
      className={`fixed inset-x-0 bottom-0 z-40 px-3 pb-3 sm:px-6 sm:pb-5 pointer-events-none transition-all duration-300 ${
        visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"
      }`}
      aria-hidden={!visible}
    >
      <div className="pointer-events-auto max-w-3xl mx-auto rounded-[10px] bg-[var(--background-card)]/95 backdrop-blur border border-[var(--gold)]/40 shadow-card p-3 sm:p-4 flex items-center gap-4">
        <div className="min-w-0 flex-1">
          <div className="font-display text-base sm:text-lg leading-tight truncate">
            Pronto para saber <em>onde você está</em>?
          </div>
          <div className="text-[11px] sm:text-xs text-muted-foreground uppercase tracking-[0.2em] mt-0.5">
            Diagnóstico · 5 min
          </div>
        </div>
        <Button size="lg" asChild className="shrink-0">
          <Link to="/diagnostico">
            Começar <ArrowRight className="w-4 h-4 ml-1" />
          </Link>
        </Button>
      </div>
    </div>
  );
}

/* ---------------- HERO ---------------- */
function Hero() {
  return (
    <section className="relative overflow-hidden grain" style={{ minHeight: "calc(100vh - 64px)" }}>
      {/* Background photo */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-cover bg-center"
        style={{
          backgroundImage: `url("${HERO_PHOTO}")`,
          opacity: 0.07,
        }}
      />
      <div aria-hidden="true" className="absolute inset-0 bg-gradient-glow pointer-events-none" />

      <div className="relative max-w-7xl mx-auto px-6 sm:px-12 pt-16 md:pt-24 pb-24 grid lg:grid-cols-[1.1fr_1fr] gap-16 items-center">
        {/* Left column — copy */}
        <div className="space-y-8 hero-rise">
          <div className="section-label">Plataforma · ENEM 2026</div>

          <h1 className="font-display font-light text-[42px] sm:text-[56px] leading-[1.05] tracking-[-0.01em]">
            Estude. Evolua. <em>Passe.</em>
          </h1>

          <p className="text-[17px] leading-[1.75] text-muted-foreground max-w-[520px] font-light">
            A Norta é uma plataforma editorial de preparação para o ENEM.
            Diagnóstico inteligente, plano personalizado e gamificação sóbria —
            tudo no lugar certo, sem ruído.
          </p>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4">
            <Button size="lg" asChild>
              <Link to="/diagnostico">
                Começar diagnóstico <ArrowRight className="w-4 h-4 ml-1" />
              </Link>
            </Button>
            <Button size="lg" variant="outline" asChild>
              <Link to="/premium">Conhecer planos</Link>
            </Button>
          </div>

          <div className="flex flex-wrap gap-x-8 gap-y-3 pt-2 text-[11px] uppercase tracking-[0.2em] text-muted-foreground">
            <span className="flex items-center gap-2">
              <span className="w-1 h-1 rounded-full bg-[var(--gold)]" /> 5 min · sem cartão
            </span>
            <span className="flex items-center gap-2">
              <span className="w-1 h-1 rounded-full bg-[var(--gold)]" /> Plano sob medida
            </span>
            <span className="flex items-center gap-2">
              <span className="w-1 h-1 rounded-full bg-[var(--gold)]" /> +12k alunos
            </span>
          </div>
        </div>

        {/* Right column — dashboard mockup */}
        <div className="hidden lg:block">
          <HeroMockup />
        </div>
      </div>

      <div className="absolute inset-x-0 bottom-0 h-px bg-[var(--gold)] opacity-[0.15]" />
    </section>
  );
}

function HeroMockup() {
  return (
    <div className="relative animate-[float_5s_ease-in-out_infinite]">
      <div
        className="rounded-[10px] bg-[var(--background-card)] border border-[var(--border)] p-6"
        style={{ boxShadow: "0 32px 80px rgba(0,0,0,0.5)" }}
      >
        {/* User header */}
        <div className="flex items-center justify-between pb-4 border-b border-border">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-gradient-cta" />
            <div>
              <div className="font-display text-base leading-tight">Marina S.</div>
              <div className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground mt-0.5">Aluna · Nível 14</div>
            </div>
          </div>
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-[4px] bg-[var(--background-2)] border border-[var(--border)] text-[10px] uppercase tracking-[0.18em] text-[var(--gold)]">
            <Trophy className="w-3 h-3" /> #142
          </div>
        </div>

        {/* XP */}
        <div className="pt-5">
          <div className="flex items-center justify-between mb-2 text-[11px] uppercase tracking-[0.2em]">
            <span className="text-muted-foreground">Experiência</span>
            <span className="text-[var(--gold)]">2.480 / 3.000 XP</span>
          </div>
          <div className="h-1.5 rounded-full bg-[var(--border)] overflow-hidden">
            <div
              className="h-full rounded-full"
              style={{
                width: "82%",
                background: "linear-gradient(90deg, #c9a96e, #e8c97e)",
                animation: "xp-grow 1.8s cubic-bezier(.2,.6,.2,1) both",
              }}
            />
          </div>
        </div>

        {/* Streak */}
        <div className="pt-6 flex items-center gap-3">
          <span className="flame-flicker text-[var(--game-orange)] text-lg">🔥</span>
          <div className="flex-1">
            <div className="text-sm">23 dias de constância</div>
            <div className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground mt-0.5">Sequência ativa</div>
          </div>
          <div className="flex gap-1.5">
            {[1,2,3,4,5,6,7].map((d) => {
              const done = d <= 5;
              const today = d === 6;
              return (
                <div
                  key={d}
                  className={`w-5 h-5 rounded-full border ${
                    today
                      ? "bg-[var(--gold)] border-[var(--gold)] north-glow"
                      : done
                      ? "bg-[var(--game-orange)] border-[var(--game-orange)]"
                      : "border-[var(--border)]"
                  }`}
                />
              );
            })}
          </div>
        </div>

        {/* Missions */}
        <div className="pt-6 space-y-3">
          <div className="text-[10px] uppercase tracking-[0.3em] text-muted-foreground">Missões de hoje</div>
          <MissionRow label="20 questões de Matemática" pct={70} color="var(--game-blue)" />
          <MissionRow label="Simulado curto · Linguagens"  pct={40} color="var(--game-purple)" />
          <MissionRow label="Revisão · Flashcards"          pct={90} color="var(--game-green)" />
        </div>
      </div>

      <style>{`
        @keyframes xp-grow { from { width: 0%; } to { width: 82%; } }
      `}</style>
    </div>
  );
}

function MissionRow({ label, pct, color }: { label: string; pct: number; color: string }) {
  return (
    <div>
      <div className="flex items-center justify-between text-[12px] mb-1.5">
        <span>{label}</span>
        <span className="text-muted-foreground">{pct}%</span>
      </div>
      <div className="h-[3px] rounded-full bg-[var(--border)] overflow-hidden">
        <div className="h-full rounded-full" style={{ width: `${pct}%`, background: color }} />
      </div>
    </div>
  );
}

/* ---------------- STATS BAR ---------------- */
function StatsBar() {
  const stats = [
    { v: 12480, suffix: "+", l: "Alunos ativos",        color: "var(--gold)" },
    { v: 180,   suffix: "",  l: "Pontos médios ganhos", color: "var(--game-blue)" },
    { v: 94,    suffix: "%", l: "Aprovação",            color: "var(--game-green)" },
    { v: 2_847, suffix: "",  l: "Diagnósticos hoje",    color: "var(--game-purple)" },
  ];
  return (
    <section className="border-y border-border bg-[var(--background-card)]">
      <div className="max-w-7xl mx-auto grid grid-cols-2 md:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-[var(--border)]">
        {stats.map((s) => (
          <CountUpStat key={s.l} value={s.v} suffix={s.suffix} label={s.l} color={s.color} />
        ))}
      </div>
    </section>
  );
}

function CountUpStat({
  value, suffix, label, color,
}: { value: number; suffix: string; label: string; color: string }) {
  const [n, setN] = useState(0);
  const ref = useRef<HTMLDivElement | null>(null);
  const started = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting && !started.current) {
            started.current = true;
            const start = performance.now();
            const dur = 1400;
            const tick = (t: number) => {
              const p = Math.min(1, (t - start) / dur);
              const eased = 1 - Math.pow(1 - p, 3);
              setN(Math.round(value * eased));
              if (p < 1) requestAnimationFrame(tick);
            };
            requestAnimationFrame(tick);
          }
        });
      },
      { threshold: 0.4 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [value]);

  return (
    <div
      ref={ref}
      className="px-6 py-10 sm:py-12 text-center transition-colors hover:bg-[var(--background-2)]"
    >
      <div className="font-display font-light text-[44px] sm:text-[50px] leading-none" style={{ color }}>
        {n.toLocaleString("pt-BR")}{suffix}
      </div>
      <div className="mt-3 text-[10px] uppercase tracking-[0.4em] text-muted-foreground">
        {label}
      </div>
    </div>
  );
}

/* ---------------- RANKING ---------------- */
function RankingSection() {
  const top = [
    { p: 1, n: "Marina S.", xp: "12.480 XP", tone: "gold"   as const },
    { p: 2, n: "Lucas P.",  xp: "11.250 XP", tone: "silver" as const },
    { p: 3, n: "Ana C.",    xp: "10.910 XP", tone: "bronze" as const },
  ];
  return (
    <section className="bg-[var(--background-2)] py-24">
      <div className="max-w-[680px] mx-auto px-6">
        <div className="section-label">Comunidade</div>
        <h2 className="font-display font-light text-[36px] sm:text-[42px] mt-4 leading-tight">
          Onde você está <em>no ranking</em> de hoje?
        </h2>
        <p className="text-muted-foreground mt-3 font-light">
          O Norta organiza um ranking diário e semanal por desempenho real —
          não por horas de tela.
        </p>

        <div className="mt-10 space-y-3">
          {top.map((r) => (
            <RankRow key={r.p} pos={r.p} name={r.n} xp={r.xp} tone={r.tone} />
          ))}
          <div className="flex items-center gap-3 px-2 py-3 text-muted-foreground">
            <div className="w-8 text-center">···</div>
          </div>
          <RankRow pos={142} name="Você" xp="2.480 XP" tone="you" />
        </div>
      </div>
    </section>
  );
}

function RankRow({
  pos, name, xp, tone,
}: { pos: number; name: string; xp: string; tone: "gold" | "silver" | "bronze" | "you" }) {
  const avatarBg =
    tone === "gold"
      ? "linear-gradient(135deg, #e8c97e, #c9a96e)"
      : tone === "silver"
      ? "linear-gradient(135deg, #d8d8d8, #a8a8a8)"
      : tone === "bronze"
      ? "linear-gradient(135deg, #d49a6a, #a86b3c)"
      : "linear-gradient(135deg, #c9a96e, #c9a96e)";

  return (
    <div
      className={`group flex items-center gap-4 px-4 py-3 rounded-[6px] border transition-all hover:translate-x-1 ${
        tone === "you"
          ? "border-[var(--gold)]/55 bg-[#1e1a12] north-glow"
          : "border-[var(--border)] bg-[var(--background-card)] hover:border-[var(--gold)]/30"
      }`}
    >
      <div className="w-8 text-[11px] uppercase tracking-[0.2em] text-muted-foreground">
        #{pos.toString().padStart(2, "0")}
      </div>
      <div className="w-10 h-10 rounded-full" style={{ background: avatarBg }} />
      <div className="flex-1">
        <div className="text-sm flex items-center gap-2">
          {name}
          {tone === "you" && (
            <span className="text-[9px] uppercase tracking-[0.25em] text-[var(--gold)] border border-[var(--gold)]/40 rounded-[3px] px-1.5 py-0.5">
              Você
            </span>
          )}
        </div>
        <div className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground mt-0.5">{xp}</div>
      </div>
      <Trophy className={`w-4 h-4 ${tone === "you" ? "text-[var(--gold)]" : "text-muted-foreground"}`} />
    </div>
  );
}

/* ---------------- BADGES ---------------- */
function BadgesSection() {
  const badges = [
    { n: "Primeiro Diagnóstico", unlocked: true },
    { n: "7 dias seguidos",       unlocked: true },
    { n: "Mestre da Redação",     unlocked: true },
    { n: "Top 100 Semanal",       unlocked: true },
    { n: "Maratona 50h",          unlocked: false },
    { n: "Nota 900+",             unlocked: false },
    { n: "Sprint ENEM",           unlocked: false },
    { n: "Lendário",              unlocked: false },
  ];

  return (
    <section className="py-24">
      <div className="max-w-5xl mx-auto px-6">
        <div className="text-center">
          <div className="section-label justify-center">Conquistas</div>
          <h2 className="font-display font-light text-[36px] sm:text-[42px] mt-4 leading-tight">
            Cada passo deixa <em>um sinal</em>.
          </h2>
        </div>

        <div className="mt-12 grid grid-cols-2 sm:grid-cols-4 gap-4">
          {badges.map((b) => (
            <div
              key={b.n}
              className={`relative aspect-square rounded-[8px] border p-5 flex flex-col items-center justify-center text-center transition-all ${
                b.unlocked
                  ? "border-[var(--gold)]/40 bg-[var(--gold)]/[0.06] hover:-translate-y-1 hover:shadow-card"
                  : "border-[var(--border)] bg-[var(--background-card)] opacity-50"
              }`}
            >
              {b.unlocked ? (
                <Award className="w-7 h-7 text-[var(--gold)]" />
              ) : (
                <Lock className="w-6 h-6 text-muted-foreground" />
              )}
              <div className={`mt-4 text-[10px] uppercase tracking-[0.18em] leading-[1.4] ${
                b.unlocked ? "text-[var(--gold)]" : "text-muted-foreground"
              }`}>
                {b.n}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------------- MISSIONS ---------------- */
function MissionsSection() {
  const items = [
    { Icon: ClipboardList, t: "20 Questões diárias",    xp: "+80 XP",  pct: 70, color: "var(--game-blue)"   },
    { Icon: Brain,         t: "Mini-simulado adaptativo", xp: "+150 XP", pct: 45, color: "var(--game-purple)" },
    { Icon: Repeat,        t: "Flashcards de revisão",   xp: "+60 XP",  pct: 90, color: "var(--game-green)"  },
    { Icon: Sparkles,      t: "Sessão com a IA",         xp: "+100 XP", pct: 25, color: "var(--game-purple)" },
    { Icon: Flame,         t: "Mantenha seu streak",     xp: "+40 XP",  pct: 100, color: "var(--game-orange)" },
    { Icon: TargetIcon,    t: "Meta semanal",            xp: "+200 XP", pct: 55, color: "var(--gold)"        },
  ];
  return (
    <section className="bg-[var(--background-2)] py-24">
      <div className="max-w-7xl mx-auto px-6">
        <div className="grid md:grid-cols-[1fr_2fr] gap-12 items-start">
          <div>
            <div className="section-label">Missões</div>
            <h2 className="font-display font-light text-[36px] sm:text-[42px] mt-4 leading-tight">
              Hábito <em>antes</em> da vontade.
            </h2>
            <p className="text-muted-foreground mt-4 font-light">
              Missões pequenas, mensuráveis e recompensadas com XP.
              É assim que o estudo deixa de ser força e vira ritmo.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            {items.map((m) => (
              <div
                key={m.t}
                className="rounded-[8px] border border-[var(--border)] bg-[var(--background-card)] p-5 hover-lift"
                style={{ borderLeft: `3px solid ${m.color}` }}
              >
                <div className="flex items-start justify-between gap-3">
                  <m.Icon className="w-5 h-5" style={{ color: m.color }} />
                  <span
                    className="text-[10px] uppercase tracking-[0.18em] px-2 py-0.5 rounded-[3px]"
                    style={{ color: m.color, background: `${m.color}24`, border: `1px solid ${m.color}66` }}
                  >
                    {m.xp}
                  </span>
                </div>
                <div className="mt-4 text-sm">{m.t}</div>
                <div className="mt-3 h-[3px] rounded-full bg-[var(--border)] overflow-hidden">
                  <div className="h-full rounded-full" style={{ width: `${m.pct}%`, background: m.color }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------------- TESTIMONIALS ---------------- */
function TestimonialsSection() {
  const items = [
    {
      photo: PHOTO_A,
      quote: "Em 3 meses subi 180 pontos. Pela primeira vez eu sabia exatamente o que estudar todo dia.",
      name: "Marina, 18",
      achievement: "Aprovada em Medicina · UFMG",
      score: "960",
    },
    {
      photo: PHOTO_B,
      quote: "Nunca consegui ter constância antes. As missões diárias me tiraram do escuro.",
      name: "João, 19",
      achievement: "Aprovado em Engenharia · USP",
      score: "920",
    },
  ];
  return (
    <section className="py-24">
      <div className="max-w-7xl mx-auto px-6">
        <div className="text-center max-w-2xl mx-auto">
          <div className="section-label justify-center">Histórias</div>
          <h2 className="font-display font-light text-[36px] sm:text-[42px] mt-4 leading-tight">
            Quem confia, <em>chega</em>.
          </h2>
        </div>
        <div className="mt-14 grid md:grid-cols-2 gap-6">
          {items.map((t) => (
            <div
              key={t.name}
              className="relative overflow-hidden rounded-[10px] border border-[var(--border)] group"
              style={{ minHeight: 360 }}
            >
              <img
                src={t.photo}
                alt=""
                loading="lazy"
                decoding="async"
                className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
              <div
                className="absolute inset-0"
                style={{
                  background:
                    "linear-gradient(to top, #0d0c0b 0%, rgba(0,0,0,0.7) 45%, transparent 75%)",
                }}
              />
              <div className="absolute top-4 right-4 px-3 py-1 rounded-[4px] bg-[var(--gold)] text-[var(--background)] text-[11px] font-semibold uppercase tracking-[0.2em]">
                {t.score}
              </div>
              <div className="relative h-full flex flex-col justify-end p-6 sm:p-8">
                <p className="font-display italic text-[20px] leading-snug text-foreground">
                  “{t.quote}”
                </p>
                <div className="mt-5 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-gradient-cta" />
                  <div>
                    <div className="text-sm">{t.name}</div>
                    <div className="text-[10px] uppercase tracking-[0.22em] text-[var(--gold)] mt-0.5">{t.achievement}</div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------------- FINAL CTA ---------------- */
function FinalCTA() {
  return (
    <section className="relative bg-[var(--background-2)] border-t border-border overflow-hidden grain">
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-cover bg-center"
        style={{ backgroundImage: `url("${HERO_PHOTO}")`, opacity: 0.08 }}
      />
      <div
        aria-hidden="true"
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(to bottom, var(--background-2) 0%, rgba(13,12,11,0.6) 50%, var(--background-2) 100%)",
        }}
      />
      <div className="relative max-w-3xl mx-auto px-6 py-28 text-center">
        <div className="section-label justify-center">Próximo passo</div>
        <h2 className="font-display font-light text-[40px] sm:text-[56px] leading-[1.05] mt-5">
          Seu plano está a <em>cinco minutos</em> daqui.
        </h2>
        <p className="text-muted-foreground mt-5 font-light max-w-lg mx-auto">
          Faça o diagnóstico, receba sua trilha e comece hoje.
          Sem cartão, sem ruído.
        </p>
        <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-4">
          <Button size="lg" asChild>
            <Link to="/diagnostico">
              Começar diagnóstico <ArrowRight className="w-4 h-4 ml-1" />
            </Link>
          </Button>
          <Button size="lg" variant="outline" asChild>
            <Link to="/premium">Ver Norta Elite</Link>
          </Button>
        </div>
        <p className="mt-10 font-display italic text-muted-foreground">
          Você sabe para onde vai.
        </p>
      </div>
    </section>
  );
}
