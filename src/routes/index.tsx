import { createFileRoute, Link, Navigate } from "@tanstack/react-router";
import { useEffect, useState, lazy, Suspense } from "react";
import { Navbar } from "@/components/Navbar";
import { AnimatedGroup } from "@/components/ui/animated-group";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/hooks/useAuth";
import { useSubscription } from "@/hooks/useSubscription";
import { trackCta, trackFunnelStep, trackSectionView } from "@/lib/analytics";
import {
  ChevronRight, Sparkles, Star, Trophy, Flame, Zap, Target, Brain, Clock,
  AlertCircle, Compass, TrendingDown, CheckCircle2, Rocket, Award, Users, BookOpen, ShieldCheck,
  CalendarClock, X, ArrowRight, TrendingUp,
} from "lucide-react";
import { motion } from "framer-motion";

/** Entrada escalonada dos blocos do bento (blur-slide). */
const bentoEnter = (index: number) => ({
  initial: { opacity: 0, filter: "blur(12px)", y: 12 },
  animate: { opacity: 1, filter: "blur(0px)", y: 0 },
  transition: { duration: 0.7, delay: 0.08 + index * 0.12, ease: [0.22, 1, 0.36, 1] as const },
});


/** Data alvo do ENEM (1º dia) — ajuste conforme o edital oficial. */
const ENEM_TARGET = new Date("2026-11-08T13:00:00-03:00");
function daysUntilEnem() {
  const diff = ENEM_TARGET.getTime() - Date.now();
  return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
}

const PremiumUpsellModal = lazy(() =>
  import("@/components/PremiumUpsellModal").then((m) => ({ default: m.PremiumUpsellModal }))
);
const StartNowModal = lazy(() =>
  import("@/components/StartNowModal").then((m) => ({ default: m.StartNowModal }))
);

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "PROVAZ — Estude com estratégia. Evolua. Passe. (ENEM)" },
      { name: "description", content: "Faça o teste e receba um plano de estudo personalizado baseado no seu nível atual. Pare de estudar no escuro." },
      { property: "og:title", content: "PROVAZ — Descubra o que falta para você passar no ENEM" },
      { property: "og:description", content: "Plano de estudo personalizado, gamificado e baseado no seu nível. Comece o teste agora com a Zuri." },
      { property: "og:url", content: "https://studyspark-enem.lovable.app/" },
      { property: "og:image", content: "https://studyspark-enem.lovable.app/provaz-og.jpg" },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      { property: "og:image:alt", content: "PROVAZ — Direção para a Aprovação, com a mascote Zuri" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "PROVAZ — Descubra o que falta para você passar no ENEM" },
      { name: "twitter:description", content: "Plano de estudo personalizado, gamificado e baseado no seu nível." },
      { name: "twitter:image", content: "https://studyspark-enem.lovable.app/provaz-og.jpg" },
    ],
    links: [{ rel: "canonical", href: "https://studyspark-enem.lovable.app/" }],
  }),
  component: Landing,
});

function Landing() {
  const { user, loading: authLoading } = useAuth();
  const { isActive, loading: subLoading } = useSubscription();
  const [showUpsell, setShowUpsell] = useState(false);
  const [showStart, setShowStart] = useState(false);
  const [startSource, setStartSource] = useState<string>("landing_start_now");

  // Hooks devem ser chamados incondicionalmente, antes de qualquer return.
  useEffect(() => {
    // Funil: visualização do landing (apenas visitantes não autenticados)
    if (!authLoading && !user) {
      trackFunnelStep("landing_view", { context: "geral", source: "landing" });
    }
  }, [authLoading, user]);

  // Tracking de conversão: cliques em CTAs + visualização de seções
  useEffect(() => {
    if (typeof document === "undefined") return;
    const main = document.getElementById("main-content");
    if (!main) return;

    // Delegação de clique em qualquer elemento marcado com data-track-cta
    const onClick = (e: Event) => {
      const target = e.target as HTMLElement | null;
      const el = target?.closest<HTMLElement>("[data-track-cta], [data-open-start-modal]");
      if (!el) return;
      const source = el.dataset.trackCta || el.dataset.openStartModal || "unknown_cta";
      const destination = el.dataset.trackDestination || el.getAttribute("href") || undefined;
      trackCta(source, { from: window.location.pathname, destination });
      if (destination === "/diagnostico") {
        trackFunnelStep("diagnostic_started", { context: "geral", source });
      }
      if (el.hasAttribute("data-open-start-modal")) {
        e.preventDefault();
        setStartSource(el.dataset.openStartModal || "landing_start_now");
        setShowStart(true);
      }
    };
    main.addEventListener("click", onClick);

    // Observador de seções: dispara section_view (uma vez por sessão)
    const sections = main.querySelectorAll<HTMLElement>("[data-track-section]");
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.4) {
            const name = (entry.target as HTMLElement).dataset.trackSection || "unknown";
            trackSectionView(name);
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: [0.4] },
    );
    sections.forEach((s) => observer.observe(s));

    return () => {
      main.removeEventListener("click", onClick);
      observer.disconnect();
    };
  }, [authLoading, user]);


  useEffect(() => {
    if (authLoading || subLoading) return;
    if (user && !isActive) {
      const t = setTimeout(() => setShowUpsell(true), 500);
      return () => clearTimeout(t);
    }
    setShowUpsell(false);
  }, [user, authLoading, subLoading, isActive]);

  // Usuário autenticado vai direto para o Dashboard
  if (!authLoading && user) {
    return <Navigate to="/dashboard" replace />;
  }

  const isLoadingStatus = authLoading || (!!user && subLoading);

  return (
    <div className="min-h-screen pb-24 sm:pb-0">
      {/* Navbar sempre visível — evita flash durante authLoading/subLoading */}
      <Navbar />
      <main id="main-content">
        {/* Placeholder de status do usuário e assinatura no topo */}
        <StatusBanner loading={isLoadingStatus} user={user} isActive={isActive} />
        <Hero />
        <LiveCounter />
        <Pain />
        <Solution />
        <Benefits />
        <SocialProof />
        <Urgency />
        <FinalCTA />
      </main>
      <Footer />
      <StickyDiagnosticCTA />
      {showUpsell && (
        <Suspense fallback={null}>
          <PremiumUpsellModal open={showUpsell} onClose={() => setShowUpsell(false)} />
        </Suspense>
      )}
      {showStart && (
        <Suspense fallback={null}>
          <StartNowModal open={showStart} onOpenChange={setShowStart} source={startSource} />
        </Suspense>
      )}
    </div>
  );
}

/* ---------------- STATUS BANNER (auth + assinatura) ---------------- */
function StatusBanner({
  loading,
  user,
  isActive,
}: {
  loading: boolean;
  user: unknown;
  isActive: boolean;
}) {
  // Sem usuário e sem loading → não ocupa espaço.
  if (!loading && !user) return null;

  return (
    <section
      aria-label="Status da sua conta"
      aria-busy={loading || undefined}
      aria-live="polite"
      className="border-b border-border/40 bg-muted/20"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-4 min-h-[52px]">
        {loading ? (
          <>
            {/* Placeholder do usuário */}
            <div className="flex items-center gap-3 min-w-0">
              <Skeleton className="w-8 h-8 rounded-full shrink-0" />
              <div className="space-y-1.5 min-w-0">
                <Skeleton className="h-3.5 w-32 sm:w-44" />
                <Skeleton className="h-3 w-20 sm:w-28" />
              </div>
            </div>
            {/* Placeholder da assinatura */}
            <div className="flex items-center gap-2 shrink-0">
              <Skeleton className="h-6 w-20 rounded-full" />
              <Skeleton className="h-8 w-24 rounded-md hidden sm:block" />
            </div>
            <span className="sr-only">Carregando status da conta e assinatura…</span>
          </>
        ) : (
          <>
            <div className="flex items-center gap-2 text-sm">
              <CheckCircle2 className="w-4 h-4 text-success shrink-0" aria-hidden="true" />
              <span className="text-muted-foreground">
                Você está autenticado{isActive ? " · Plano " : ""}
                {isActive && <strong className="text-foreground">Premium ativo</strong>}
                {!isActive && " · "}
                {!isActive && <strong className="text-foreground">Plano gratuito</strong>}
              </span>
            </div>
            {!isActive && (
              <Button size="sm" variant="outline" asChild className="shrink-0">
                <Link to="/pricing" data-track-cta="status_banner_plans" data-track-destination="/pricing">Ver planos</Link>
              </Button>
            )}
          </>
        )}
      </div>
    </section>
  );
}

/* ---------------- STICKY DIAGNOSTIC CTA ---------------- */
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
      <div className="pointer-events-auto max-w-3xl mx-auto rounded-2xl bg-card/95 backdrop-blur border-2 border-primary/30 shadow-glow p-3 sm:p-4 flex items-center gap-3">
        <div className="hidden sm:flex w-11 h-11 rounded-xl bg-gradient-cta items-center justify-center shrink-0 shadow-glow">
          <Sparkles className="w-5 h-5 text-white" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="font-semibold text-sm sm:text-base leading-tight truncate">
            Pronto para descobrir seu nível?
          </div>
          <div className="text-[11px] sm:text-xs text-muted-foreground truncate">
            5 min · rápido
          </div>
        </div>
        <Button size="lg" className="bg-gradient-cta shadow-glow h-11 sm:h-12 px-4 sm:px-6 text-sm sm:text-base font-semibold shrink-0" asChild>
          <Link to="/diagnostico" data-track-cta="sticky_cta" data-track-destination="/diagnostico">
            Começar <ChevronRight className="w-4 h-4 ml-1" />
          </Link>
        </Button>
      </div>
    </div>
  );
}

/* ---------------- HERO ---------------- */

function Hero() {
  const [days, setDays] = useState<number | null>(null);
  useEffect(() => {
    setDays(daysUntilEnem());
    const id = setInterval(() => setDays(daysUntilEnem()), 60_000);
    return () => clearInterval(id);
  }, []);

  return (
    // `dark` escopa os tokens escuros da identidade "High-Energy Bento"
    // só para o hero, sem hardcodar cores.
    <section
      data-track-section="hero"
      className="dark relative overflow-hidden bg-background text-foreground"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 md:py-16">
        <div className="bento-grid">
          {/* ---------- Bloco dominante: promessa + CTA ---------- */}
          <motion.div {...bentoEnter(0)} className="bento-card md:col-span-4 md:row-span-2 flex flex-col justify-center p-8 sm:p-12">
            <div className="bento-glow -top-24 -left-24" aria-hidden="true" />
            <div className="relative z-10">
              <span
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-destructive/10 text-destructive text-eyebrow ring-1 ring-destructive/20"
                aria-live="polite"
              >
                <CalendarClock className="w-3.5 h-3.5" />
                {days === null ? (
                  <span>Faltam poucos dias para o ENEM</span>
                ) : (
                  <span>Faltam <strong className="tabular-nums">{days}</strong> dias para o ENEM</span>
                )}
              </span>

              <h1 className="mt-6 font-display font-bold tracking-tight leading-[1.05] text-4xl sm:text-5xl lg:text-6xl">
                Pare de estudar no escuro.{" "}
                <span className="text-primary">Descubra em 5 minutos</span> o que falta pra você passar no ENEM.
              </h1>

              <p className="mt-6 text-body-lg text-muted-foreground max-w-lg">
                Um <strong className="text-foreground">plano de estudo personalizado</strong>, feito com base no seu
                nível real — não em achismo. Você vai saber exatamente o que estudar todo dia até a prova.
              </p>

              <div className="mt-8 flex flex-col sm:flex-row gap-4">
                <Button
                  size="lg"
                  className="w-full sm:w-auto h-14 px-8 text-base font-bold rounded-xl bg-primary text-primary-foreground shadow-glow hover:bg-primary/90 transition-transform hover:scale-[1.03]"
                  asChild
                >
                  <Link to="/diagnostico" data-track-cta="hero_primary" data-track-destination="/diagnostico">
                    <Sparkles className="w-5 h-5 mr-1" />
                    Fazer diagnóstico agora
                    <ChevronRight className="w-5 h-5 ml-1" />
                  </Link>
                </Button>
                <Button
                  type="button"
                  size="lg"
                  variant="outline"
                  className="w-full sm:w-auto h-14 px-8 text-base font-medium rounded-xl border-border hover:border-border-strong bg-transparent"
                  data-open-start-modal="hero_start_now"
                >
                  Ver como funciona
                </Button>
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-body-sm text-muted-foreground">
                <span className="inline-flex items-center gap-1.5"><Clock className="w-4 h-4" /> 5 minutos</span>
                <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4 text-success" /> Sem cartão</span>
                <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4 text-success" /> Resultado na hora</span>
              </div>
            </div>
          </motion.div>

          {/* ---------- Prova social ---------- */}
          <motion.div {...bentoEnter(1)} className="bento-card md:col-span-2 flex flex-col justify-between gap-6">
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((i) => (
                <Star key={i} className="w-4 h-4 fill-warning text-warning" />
              ))}
              <span className="ml-2 text-body-sm font-semibold text-foreground tabular-nums">4.9</span>
              <span className="text-body-sm text-muted-foreground">· +12k avaliações</span>
            </div>
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="relative flex h-2.5 w-2.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-success opacity-75" />
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-success" />
                </span>
                <p className="font-display font-bold text-xl text-foreground tabular-nums">+50 mil alunos</p>
              </div>
              <p className="text-body-sm text-muted-foreground">
                A maior comunidade de estudo para o ENEM do país — 2.847 começaram o teste só hoje.
              </p>
            </div>
          </motion.div>

          {/* ---------- Comparativo: estudo comum ---------- */}
          <motion.div {...bentoEnter(2)} className="bento-card md:col-span-1 opacity-80">
            <p className="text-eyebrow mb-4">Estudo comum</p>
            <div className="space-y-3" aria-hidden="true">
              <div className="h-2 w-full rounded-full bg-muted-foreground/15" />
              <div className="h-2 w-3/4 rounded-full bg-muted-foreground/15" />
              <div className="h-2 w-1/2 rounded-full bg-muted-foreground/15" />
            </div>
            <p className="mt-4 text-body-xs text-muted-foreground">Cansaço, achismo e nota parada.</p>
          </motion.div>

          {/* ---------- Comparativo: com PROVAZ ---------- */}
          <motion.div {...bentoEnter(3)} className="bento-card bento-card-primary md:col-span-1">
            <Zap className="absolute top-4 right-4 w-5 h-5 text-accent" aria-hidden="true" />
            <p className="text-eyebrow text-accent mb-4">Com a PROVAZ</p>
            <div className="space-y-3" aria-hidden="true">
              <div className="h-2 w-full rounded-full bg-primary" />
              <div className="h-2 w-full rounded-full bg-primary" />
              <div className="h-2 w-full rounded-full bg-accent" />
            </div>
            <p className="mt-4 text-body-xs font-semibold text-foreground">Foco no que cai. Nota subindo.</p>
          </motion.div>
        </div>
      </div>
    </section>
  );
}

function HeroCard() {
  return (
    <div className="relative animate-[float_6s_ease-in-out_infinite]">
      <Card className="p-6 shadow-glow bg-gradient-card border-2 border-primary/10">
        <div className="flex items-center justify-between mb-4">
          <div>
            <div className="text-xs text-muted-foreground">Seu plano após o teste</div>
            <div className="font-display font-bold text-2xl">Trilha personalizada</div>
          </div>
          <div className="w-14 h-14 rounded-2xl bg-gradient-cta flex items-center justify-center shadow-glow">
            <Target className="w-7 h-7 text-white" />
          </div>
        </div>
        <div className="space-y-3">
          <ProgressBar label="Matemática" value={72} color="oklch(0.52 0.24 290)" />
          <ProgressBar label="Linguagens" value={85} color="oklch(0.58 0.20 250)" />
          <ProgressBar label="Humanas" value={48} color="oklch(0.68 0.20 285)" />
          <ProgressBar label="Natureza" value={61} color="oklch(0.60 0.22 270)" />
        </div>
        <div className="mt-5 pt-5 border-t border-border/50 flex items-center justify-between">
          <div className="flex items-center gap-2"><Flame className="w-5 h-5 text-warning" /> <span className="font-semibold">23 dias</span> de streak</div>
          <div className="flex items-center gap-2"><Zap className="w-5 h-5 text-primary" /> <span className="font-semibold">2.480 XP</span></div>
        </div>
      </Card>
      <div className="absolute -top-6 -right-4 bg-card shadow-card rounded-2xl px-4 py-3 flex items-center gap-2 animate-[bounce-soft_2s_ease-in-out_infinite]">
        <div className="w-9 h-9 rounded-full bg-success/15 flex items-center justify-center"><CheckCircle2 className="w-5 h-5 text-success" /></div>
        <div><div className="text-xs text-muted-foreground">Conquista</div><div className="font-semibold text-sm">+150 XP</div></div>
      </div>
      <div className="absolute -bottom-4 -left-6 bg-card shadow-card rounded-2xl px-4 py-3 flex items-center gap-2">
        <Award className="w-6 h-6 text-warning" />
        <div><div className="text-xs text-muted-foreground">Top</div><div className="font-semibold text-sm">#142 nacional</div></div>
      </div>
    </div>
  );
}

function ProgressBar({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div>
      <div className="flex justify-between text-sm mb-1.5"><span>{label}</span><span className="font-semibold">{value}%</span></div>
      <div className="h-2.5 rounded-full bg-muted overflow-hidden">
        <div className="h-full rounded-full transition-all" style={{ width: `${value}%`, background: color }} />
      </div>
    </div>
  );
}

/* ---------------- LIVE COUNTER ---------------- */
function LiveCounter() {
  return (
    <section data-track-section="live_counter" className="border-y border-border/50 bg-gradient-cta text-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-center gap-3 text-sm md:text-base font-medium text-center">
        <span className="relative flex h-2.5 w-2.5">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75" />
          <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-white" />
        </span>
        <span><strong>2.847 alunos</strong> começaram o teste só hoje · entre agora e descubra seu nível</span>
      </div>
    </section>
  );
}

/* ---------------- PAIN — Antes vs Depois ---------------- */
function Pain() {
  const antes = [
    "Abre o caderno e não sabe por onde começar",
    "Estuda horas e a nota do simulado não sobe",
    "Cronograma genérico que ninguém segue",
    "Ansiedade crescendo a cada semana",
    "Estuda o que 'acha' que cai — e erra o foco",
  ];
  const depois = [
    "Sabe exatamente o que estudar hoje, amanhã e depois",
    "Missões diárias focadas nas suas maiores lacunas",
    "Plano feito pelo seu nível real, ajustado toda semana",
    "Nota projetada subindo — você vê o progresso",
    "Foco no que mais cai no ENEM, sem perder tempo",
  ];
  return (
    <section data-track-section="pain" className="max-w-7xl mx-auto px-4 sm:px-6 py-12 md:py-20">
      <div className="text-center max-w-2xl mx-auto mb-10 md:mb-14">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-destructive/10 text-destructive text-xs font-semibold mb-4">
          A DIFERENÇA É BRUTAL
        </div>
        <h2 className="text-2xl sm:text-4xl font-bold">
          Estudar sozinho <span className="text-destructive">vs.</span> Estudar com um plano{" "}
          <span className="text-gradient">feito pra você</span>
        </h2>
        <p className="text-muted-foreground mt-3">O que muda quando você para de adivinhar.</p>
      </div>

      <div className="grid md:grid-cols-2 gap-5">
        {/* ANTES */}
        <Card className="p-6 md:p-8 border-2 border-destructive/20 bg-destructive/5 relative">
          <div className="flex items-center gap-2 mb-5">
            <div className="w-10 h-10 rounded-xl bg-destructive/15 flex items-center justify-center">
              <TrendingDown className="w-5 h-5 text-destructive" />
            </div>
            <div>
              <div className="text-[11px] uppercase tracking-wider font-bold text-destructive">Antes</div>
              <h3 className="font-bold text-lg">Estudando no escuro</h3>
            </div>
          </div>
          <ul className="space-y-3">
            {antes.map((t) => (
              <li key={t} className="flex items-start gap-3">
                <div className="mt-0.5 w-5 h-5 rounded-full bg-destructive/15 flex items-center justify-center shrink-0">
                  <X className="w-3.5 h-3.5 text-destructive" />
                </div>
                <span className="text-sm text-foreground/80">{t}</span>
              </li>
            ))}
          </ul>
        </Card>

        {/* DEPOIS */}
        <Card className="p-6 md:p-8 border-2 border-primary/30 bg-gradient-card relative overflow-hidden shadow-glow">
          <div className="absolute inset-0 bg-gradient-glow opacity-40 pointer-events-none" aria-hidden="true" />
          <div className="relative">
            <div className="flex items-center gap-2 mb-5">
              <div className="w-10 h-10 rounded-xl bg-gradient-cta flex items-center justify-center shadow-glow">
                <TrendingUp className="w-5 h-5 text-white" />
              </div>
              <div>
                <div className="text-[11px] uppercase tracking-wider font-bold text-primary">Depois</div>
                <h3 className="font-bold text-lg">Com plano da PROVAZ</h3>
              </div>
            </div>
            <ul className="space-y-3">
              {depois.map((t) => (
                <li key={t} className="flex items-start gap-3">
                  <div className="mt-0.5 w-5 h-5 rounded-full bg-success/15 flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-3.5 h-3.5 text-success" />
                  </div>
                  <span className="text-sm text-foreground">{t}</span>
                </li>
              ))}
            </ul>
          </div>
        </Card>
      </div>

      <div className="text-center mt-10">
        <Button size="lg" className="bg-gradient-cta shadow-glow h-12 sm:h-14 px-6 sm:px-8" asChild>
          <Link to="/diagnostico" data-track-cta="pain_primary" data-track-destination="/diagnostico">
            Quero sair do escuro agora <ArrowRight className="w-5 h-5 ml-1" />
          </Link>
        </Button>
        <p className="text-xs text-muted-foreground mt-3">5 minutos · sem cadastro · resultado na hora</p>
      </div>
    </section>
  );
}

/* ---------------- SOLUTION ---------------- */
function Solution() {
  const steps = [
    { n: "01", icon: Brain, t: "Faça o teste de nível", d: "5 minutos respondendo perguntas inteligentes. Mapeamos exatamente o que você sabe e o que ainda precisa aprender." },
    { n: "02", icon: Sparkles, t: "Nossa IA monta seu plano", d: "Em segundos, criamos uma trilha 100% personalizada com foco no que mais cai no ENEM e nas suas maiores fraquezas." },
    { n: "03", icon: Rocket, t: "Estude com clareza todo dia", d: "Missões diárias gamificadas, simulados e revisões automáticas. Você só precisa abrir e seguir o caminho." },
  ];
  return (
    <section data-track-section="solution" className="bg-gradient-card py-12 md:py-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="text-center max-w-2xl mx-auto mb-14">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-semibold mb-4">
            COMO FUNCIONA
          </div>
          <h2 className="text-2xl sm:text-4xl font-bold">Um plano feito <span className="text-gradient">só pra você</span> em 3 passos</h2>
          <p className="text-muted-foreground mt-3">Chega de tentar adivinhar o que estudar. A gente te mostra o caminho exato.</p>
        </div>
        <div className="grid md:grid-cols-3 gap-5 mb-12">
          {steps.map((s) => (
            <Card key={s.n} className="p-7 relative overflow-hidden hover:shadow-glow transition-all">
              <div className="font-display font-bold text-sm text-gradient mb-3">PASSO {s.n}</div>
              <div className="w-14 h-14 rounded-2xl bg-gradient-cta flex items-center justify-center mb-4 shadow-glow">
                <s.icon className="w-7 h-7 text-white" />
              </div>
              <h3 className="font-bold text-xl mb-2">{s.t}</h3>
              <p className="text-sm text-muted-foreground">{s.d}</p>
            </Card>
          ))}
        </div>
        <div className="text-center">
          <Button size="lg" className="bg-gradient-cta shadow-glow h-12 sm:h-14 px-6 sm:px-8" asChild>
            <Link to="/diagnostico" data-track-cta="solution_primary" data-track-destination="/diagnostico">Fazer teste agora <ChevronRight className="w-5 h-5 ml-1" /></Link>
          </Button>
        </div>
      </div>
    </section>
  );
}

/* ---------------- BENEFITS ---------------- */
function Benefits() {
  const items = [
    { icon: Target, t: "Plano 100% personalizado", d: "Seu plano é único. Adaptado ao seu nível, ao seu ritmo e à sua meta de pontuação." },
    { icon: BookOpen, t: "Foco no que mais cai", d: "Estudamos os últimos 10 anos do ENEM pra você não perder tempo com o que quase nunca aparece." },
    { icon: Clock, t: "Economize horas por semana", d: "Diga adeus aos cronogramas genéricos. Aproveite cada minuto de estudo no que realmente importa." },
    { icon: Trophy, t: "Gamificação que vicia", d: "XP, níveis, conquistas e ranking. Estudar vira hábito porque vira diversão." },
    { icon: Zap, t: "Revisão automática", d: "Algoritmo de repetição espaçada revisa o que você esquece — sem você precisar pensar." },
    { icon: ShieldCheck, t: "Acompanhamento real", d: "Veja sua nota projetada subir semana após semana. Saiba que está no caminho certo." },
  ];
  return (
    <section data-track-section="benefits" className="max-w-7xl mx-auto px-4 sm:px-6 py-12 md:py-20">
      <div className="text-center max-w-2xl mx-auto mb-12">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-success/10 text-success text-xs font-semibold mb-4">
          O QUE VOCÊ GANHA
        </div>
        <h2 className="text-2xl sm:text-4xl font-bold">Tudo pensado pra <span className="text-gradient">você passar</span></h2>
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {items.map((it) => (
          <Card key={it.t} className="p-6 hover:shadow-glow hover:-translate-y-1 transition-all border-2 border-transparent hover:border-primary/20">
            <div className="w-12 h-12 rounded-xl bg-gradient-cta flex items-center justify-center mb-4 shadow-glow">
              <it.icon className="w-6 h-6 text-white" />
            </div>
            <h3 className="font-bold text-lg mb-1.5">{it.t}</h3>
            <p className="text-sm text-muted-foreground">{it.d}</p>
          </Card>
        ))}
      </div>
      <div className="text-center mt-10">
        <Button size="lg" className="bg-gradient-cta shadow-glow h-12 sm:h-14 px-6 sm:px-8" asChild>
          <Link to="/diagnostico" data-track-cta="benefits_primary" data-track-destination="/diagnostico">Quero meu plano personalizado <ChevronRight className="w-5 h-5 ml-1" /></Link>
        </Button>
      </div>
    </section>
  );
}

/* ---------------- SOCIAL PROOF ---------------- */
function SocialProof() {
  const t = [
    { n: "Marina, 18", c: "Em 3 meses subi 180 pontos. O plano personalizado faz toda a diferença. Eu sabia exatamente o que estudar todo dia.", a: "Aprovada em Medicina UFMG", color: 290 },
    { n: "João, 19", c: "Nunca consegui ter constância antes. As missões diárias me viciaram (no bom sentido). Saiu da minha cabeça que estudar era chato.", a: "Aprovado em Engenharia USP", color: 250 },
    { n: "Carla, 17", c: "Adoro o ranking, parece game. E o melhor: minha nota só sobe. Tirei 920 na redação no último simulado!", a: "1ª colocada do colégio", color: 320 },
    { n: "Pedro, 20", c: "Tava perdido depois de tentar o ENEM duas vezes. O teste mostrou exatamente onde eu travava. Esse ano vai ser diferente.", a: "Estudante Pré-vestibular", color: 200 },
  ];
  return (
    <section data-track-section="social_proof" className="bg-gradient-card py-12 md:py-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-warning/15 text-warning-foreground text-xs font-semibold mb-4">
            <Star className="w-3 h-3 fill-current" /> +12.000 AVALIAÇÕES 5 ESTRELAS
          </div>
          <h2 className="text-2xl sm:text-4xl font-bold">Histórias reais de quem <span className="text-gradient">passou</span></h2>
          <p className="text-muted-foreground mt-3">Não é sorte. É plano.</p>
        </div>

        {/* Stats hero — números primeiro pra impacto imediato */}
        <div className="grid grid-cols-3 gap-3 sm:gap-6 max-w-4xl mx-auto text-center mb-12">
          {[
            { v: "+50k", l: "alunos ativos" },
            { v: "+180", l: "pontos de média" },
            { v: "94%", l: "de aprovação" },
          ].map(s => (
            <Card key={s.l} className="p-4 sm:p-6 border-2 border-primary/10">
              <div className="text-3xl sm:text-5xl font-display font-bold text-gradient">{s.v}</div>
              <div className="text-[11px] sm:text-sm text-muted-foreground mt-1 font-medium">{s.l}</div>
            </Card>
          ))}
        </div>

        <div className="grid md:grid-cols-2 gap-5">
          {t.map((x) => (
            <Card key={x.n} className="p-6 hover:shadow-glow transition-all">
              <div className="flex gap-1 mb-3">{[1,2,3,4,5].map(i => <Star key={i} className="w-4 h-4 fill-warning text-warning" />)}</div>
              <p className="text-foreground/90 mb-4 italic">"{x.c}"</p>
              <div className="flex items-center gap-3 pt-3 border-t border-border/50">
                <div className="w-10 h-10 rounded-full" style={{ background: `oklch(0.65 0.18 ${x.color})` }} />
                <div>
                  <div className="font-semibold text-sm">{x.n}</div>
                  <div className="text-xs text-success font-medium">{x.a}</div>
                </div>
              </div>
            </Card>
          ))}
        </div>

        <div className="text-center mt-10">
          <Button size="lg" className="bg-gradient-cta shadow-glow h-12 sm:h-14 px-6 sm:px-8" asChild>
            <Link to="/diagnostico" data-track-cta="social_proof_primary" data-track-destination="/diagnostico">Quero ser o próximo aprovado <ArrowRight className="w-5 h-5 ml-1" /></Link>
          </Button>
        </div>
      </div>
    </section>
  );
}

/* ---------------- URGENCY ---------------- */
function Urgency() {
  return (
    <section data-track-section="urgency" className="max-w-5xl mx-auto px-4 sm:px-6 py-12 md:py-16">
      <Card className="p-6 md:p-12 border-2 border-primary/30 bg-gradient-card relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-glow opacity-30" />
        <div className="relative grid md:grid-cols-2 gap-6 md:gap-8 items-center">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-warning/15 text-warning-foreground text-xs font-semibold mb-4">
              <Flame className="w-3 h-3" /> AGORA MESMO
            </div>
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold mb-3">
              Mais de <span className="text-gradient">2.847 alunos</span> começaram o teste hoje
            </h2>
            <p className="text-muted-foreground">Cada dia que passa sem um plano é um dia a menos pra preparação. O ENEM não espera. <strong className="text-foreground">Comece agora.</strong></p>
          </div>
          <div className="space-y-3">
            {[
              { n: "Ana C.", a: "começou agora", t: "São Paulo" },
              { n: "Rafael M.", a: "começou há 1 min", t: "Recife" },
              { n: "Júlia S.", a: "começou há 2 min", t: "Curitiba" },
              { n: "Lucas P.", a: "começou há 3 min", t: "Salvador" },
            ].map((u, i) => (
              <div key={i} className="flex items-center gap-3 p-3 bg-card rounded-xl border border-border shadow-card animate-[fade-up_0.6s_ease-out]">
                <div className="w-10 h-10 rounded-full" style={{ background: `oklch(0.65 0.18 ${200 + i * 30})` }} />
                <div className="flex-1">
                  <div className="text-sm font-semibold">{u.n} <span className="text-muted-foreground font-normal">— {u.t}</span></div>
                  <div className="text-xs text-success">{u.a}</div>
                </div>
                <div className="w-2 h-2 rounded-full bg-success animate-pulse" />
              </div>
            ))}
          </div>
        </div>
      </Card>
    </section>
  );
}

/* ---------------- FINAL CTA ---------------- */
function FinalCTA() {
  return (
    <section data-track-section="final_cta" className="max-w-7xl mx-auto px-4 sm:px-6 pb-12 md:pb-20">
      <div className="bg-gradient-cta rounded-2xl md:rounded-3xl p-6 sm:p-10 md:p-16 text-center text-white shadow-glow relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-glow opacity-50" />
        <div className="relative">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 backdrop-blur text-xs font-semibold mb-5">
            <Users className="w-3 h-3" /> JUNTE-SE A +50 MIL ESTUDANTES
          </div>
          <h2 className="text-2xl sm:text-3xl md:text-5xl font-bold mb-4">Seu plano de aprovação está a <span className="underline decoration-wavy decoration-white/50">5 minutos</span> daqui.</h2>
          <p className="text-white/90 max-w-xl mx-auto mb-8 text-base sm:text-lg">Faça o teste agora. Seu plano fica pronto na hora.</p>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3">
            <Button size="lg" className="w-full sm:w-auto bg-white text-primary hover:bg-white/90 h-14 sm:h-16 px-6 sm:px-10 text-base font-bold animate-[pulse-glow_2.5s_ease-in-out_infinite]" asChild>
              <Link to="/diagnostico" data-track-cta="final_cta_primary" data-track-destination="/diagnostico">Fazer teste agora <ChevronRight className="w-5 h-5 ml-1" /></Link>
            </Button>
            <Button
              type="button"
              size="lg"
              variant="outline"
              className="w-full sm:w-auto h-14 sm:h-16 px-6 sm:px-8 text-base font-bold bg-transparent border-2 border-white text-white hover:bg-white/10 hover:text-white"
              data-open-start-modal="final_cta_start_now"
            >
              Começar agora
            </Button>
          </div>
          <div className="mt-5 text-sm text-white/80 flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
            <span className="flex items-center gap-1"><CheckCircle2 className="w-4 h-4" /> 5 minutos</span>
            <span className="flex items-center gap-1"><CheckCircle2 className="w-4 h-4" /> Sem cartão</span>
            <span className="flex items-center gap-1"><CheckCircle2 className="w-4 h-4" /> Resultado na hora</span>
          </div>
        </div>
      </div>
    </section>
  );
}
