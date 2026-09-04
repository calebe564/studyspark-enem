import { createFileRoute, Link, Navigate } from "@tanstack/react-router";
import { useEffect, useState, lazy, Suspense } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Navbar } from "@/components/Navbar";
import { AnimatedGroup } from "@/components/ui/animated-group";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/hooks/useAuth";
import { useSubscription } from "@/hooks/useSubscription";
import { AREAS } from "@/lib/studyPlan";
import zuriHeroIcon from "@/assets/zuri-hero-icon.png";
import { trackCta, trackFunnelStep, trackSectionView } from "@/lib/analytics";
import {
  ChevronRight,
  Sparkles,
  Trophy,
  Flame,
  Zap,
  Target,
  Brain,
  Clock,
  AlertCircle,
  Compass,
  TrendingDown,
  CheckCircle2,
  Rocket,
  Award,
  Users,
  BookOpen,
  ShieldCheck,
  CalendarClock,
  X,
  ArrowRight,
  TrendingUp,
} from "lucide-react";

/** Data alvo do ENEM (1º dia) - ajuste conforme o edital oficial. */
const ENEM_TARGET = new Date("2026-11-08T13:00:00-03:00");
function daysUntilEnem() {
  const diff = ENEM_TARGET.getTime() - Date.now();
  return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
}

const HERO_FEATURES = [
  { icon: Target, label: "Diagnóstico preciso" },
  { icon: TrendingUp, label: "Plano personalizado" },
  { icon: Brain, label: "Acompanhamento real" },
  { icon: Rocket, label: "Resultados de verdade" },
];

const PremiumUpsellModal = lazy(() =>
  import("@/components/PremiumUpsellModal").then((m) => ({ default: m.PremiumUpsellModal })),
);
const StartNowModal = lazy(() =>
  import("@/components/StartNowModal").then((m) => ({ default: m.StartNowModal })),
);

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "PROVAZ - Estude com estratégia. Evolua. Passe. (ENEM)" },
      {
        name: "description",
        content:
          "Plataforma premium para ENEM, vestibulares e concursos: diagnóstico, plano personalizado, simulados e redações corrigidas para evoluir e passar.",
      },
      { property: "og:title", content: "PROVAZ - Estude com estratégia. Evolua. Passe. (ENEM)" },
      {
        property: "og:description",
        content:
          "Plataforma premium para ENEM, vestibulares e concursos: diagnóstico, plano personalizado, simulados e redações corrigidas para evoluir e passar.",
      },
      { property: "og:url", content: "https://provazpro.com/" },
      { property: "og:image", content: "https://provazpro.com/provaz-og.jpg" },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      {
        property: "og:image:alt",
        content: "PROVAZ - Direção para a Aprovação, com a mascote Zuri",
      },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "PROVAZ - Estude com estratégia. Evolua. Passe. (ENEM)" },
      {
        name: "twitter:description",
        content:
          "Plataforma premium para ENEM, vestibulares e concursos: diagnóstico, plano personalizado, simulados e redações corrigidas para evoluir e passar.",
      },
      { name: "twitter:image", content: "https://provazpro.com/provaz-og.jpg" },
    ],
    links: [{ rel: "canonical", href: "https://provazpro.com/" }],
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
      {/* Navbar sempre visível - evita flash durante authLoading/subLoading */}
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
                <Link
                  to="/pricing"
                  data-track-cta="status_banner_plans"
                  data-track-destination="/pricing"
                >
                  Ver planos
                </Link>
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
        <Button
          size="lg"
          className="bg-gradient-cta shadow-glow h-11 sm:h-12 px-4 sm:px-6 text-sm sm:text-base font-semibold shrink-0"
          asChild
        >
          <Link to="/diagnostico" data-track-cta="sticky_cta" data-track-destination="/diagnostico">
            Começar <ChevronRight className="w-4 h-4 ml-1" />
          </Link>
        </Button>
      </div>
    </div>
  );
}

/* ---------------- HERO ---------------- */

/* Palavra que gira dentro do headline, ciclando pelas 4 áreas reais do ENEM
   (mesmas usadas no diagnóstico e no plano de estudo) - reforça que o plano
   é específico por área, não genérico. */
function RotatingArea() {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setIndex((i) => (i + 1) % AREAS.length), 2000);
    return () => clearInterval(id);
  }, []);
  return (
    <span className="inline-grid align-bottom overflow-hidden text-left">
      <AnimatePresence mode="wait">
        <motion.span
          key={AREAS[index].key}
          initial={{ y: 24, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -24, opacity: 0 }}
          transition={{ type: "spring", stiffness: 300, damping: 28 }}
          className="col-start-1 row-start-1 whitespace-nowrap text-gradient"
        >
          {AREAS[index].name}
        </motion.span>
      </AnimatePresence>
      {/* reserva a largura do nome mais longo pra não cortar nem empurrar o texto */}
      <span aria-hidden="true" className="col-start-1 row-start-1 invisible whitespace-nowrap">
        Ciências da Natureza
      </span>
    </span>
  );
}

function Hero() {
  const [days, setDays] = useState<number | null>(null);
  useEffect(() => {
    setDays(daysUntilEnem());
    const id = setInterval(() => setDays(daysUntilEnem()), 60_000);
    return () => clearInterval(id);
  }, []);

  return (
    <section
      data-track-section="hero"
      className="relative overflow-hidden min-h-[640px] sm:min-h-[680px]"
    >
      <div
        aria-hidden="true"
        className="hidden lg:block absolute -right-24 top-1/2 -translate-y-1/2 w-[640px] h-[640px] rounded-full bg-gradient-brand opacity-[0.16] blur-3xl pointer-events-none"
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-8 pb-12 md:pt-16 md:pb-20 relative grid lg:grid-cols-[1.05fr_0.95fr] gap-10 lg:gap-6 items-center">
        <AnimatedGroup
          preset="blur-slide"
          className="space-y-5 md:space-y-6 flex flex-col items-center lg:items-start text-center lg:text-left"
        >
          <div className="text-xs sm:text-sm font-bold tracking-widest text-primary uppercase">
            Seu melhor desempenho no ENEM começa agora
          </div>

          <h1 className="font-marketing uppercase italic text-4xl sm:text-5xl lg:text-6xl leading-[0.95] tracking-tight text-balance max-w-xl">
            O plano certo
            <br />
            para sua
            <br />
            <span className="text-primary">melhor nota</span>
          </h1>
          <p className="text-sm sm:text-lg text-muted-foreground max-w-xl">
            Estudo inteligente, foco no que importa e acompanhamento real para você sair na frente e
            descobrir em 5 minutos o que falta em <RotatingArea />
            <span className="inline-block pl-1 pt-0.5">pra passar no ENEM.</span>
          </p>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-start justify-center lg:justify-start gap-x-6 gap-y-3 text-xs sm:text-sm">
            {HERO_FEATURES.map(({ icon: Icon, label }) => (
              <div key={label} className="flex items-center gap-2">
                <Icon className="w-4 h-4 text-primary shrink-0" />
                <span className="font-medium text-left">{label}</span>
              </div>
            ))}
          </div>

          <div className="w-full sm:w-auto flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="relative isolate w-full sm:w-auto">
              <span className="cta-ring" aria-hidden="true" />
              <Button
                size="lg"
                className="cta-pulse w-full sm:w-auto bg-gradient-cta shadow-glow hover:opacity-90 text-base sm:text-lg font-semibold h-12 sm:h-16 px-5 sm:px-10 ring-2 ring-primary/30 ring-offset-2 ring-offset-background"
                asChild
              >
                <Link
                  to="/diagnostico"
                  data-track-cta="hero_primary"
                  data-track-destination="/diagnostico"
                >
                  <Sparkles className="w-5 h-5 mr-1" />
                  Fazer diagnóstico gratuito
                  <ChevronRight className="w-5 h-5 ml-1" />
                </Link>
              </Button>
            </div>
            <Button
              size="lg"
              variant="outline"
              className="w-full sm:w-auto h-12 sm:h-16 px-5 sm:px-8 text-base sm:text-lg font-semibold border-2"
              asChild
            >
              <Link to="/pricing">Ver planos</Link>
            </Button>
          </div>

          <div className="flex flex-wrap items-center justify-center lg:justify-start gap-x-4 gap-y-2 pt-1 text-xs sm:text-sm text-muted-foreground">
            <div className="flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-success" /> Sem cadastro
            </div>
            <div className="flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-success" /> Grátis para começar
            </div>
            <div className="flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-success" /> Cancela quando quiser
            </div>
          </div>
        </AnimatedGroup>

        <div className="relative hidden lg:flex justify-center items-center">
          <img
            src={zuriHeroIcon}
            alt="Zuri, a mascote da PROVAZ"
            className="w-full max-w-md h-auto drop-shadow-2xl animate-logo-pop"
            width={857}
            height={900}
          />
          {days !== null && (
            <div className="absolute bottom-6 -left-2 xl:left-4 rounded-2xl bg-card border shadow-lg px-4 py-3 flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-gradient-cta flex items-center justify-center shrink-0">
                <CalendarClock className="w-4 h-4 text-white" />
              </div>
              <div>
                <div className="font-display text-lg font-bold leading-none tabular-nums">
                  {days}
                </div>
                <div className="text-[11px] text-muted-foreground">dias até o ENEM</div>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

/* ---------------- LIVE COUNTER ---------------- */
function LiveCounter() {
  return (
    <section
      data-track-section="live_counter"
      className="border-y border-border/50 bg-gradient-cta text-white"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-center gap-3 text-sm md:text-base font-medium text-center">
        <span className="relative flex h-2.5 w-2.5">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75" />
          <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-white" />
        </span>
        <span>
          <strong>Diagnóstico gratuito</strong> · leva 5 minutos e mostra seu nível na hora
        </span>
      </div>
    </section>
  );
}

/* ---------------- PAIN - Antes vs Depois ---------------- */
function Pain() {
  const antes = [
    "Abre o caderno e não sabe por onde começar",
    "Estuda horas e a nota do simulado não sobe",
    "Cronograma genérico que ninguém segue",
    "Ansiedade crescendo a cada semana",
    "Estuda o que 'acha' que cai - e erra o foco",
  ];
  const depois = [
    "Sabe exatamente o que estudar hoje, amanhã e depois",
    "Missões diárias focadas nas suas maiores lacunas",
    "Plano feito pelo seu nível real, ajustado toda semana",
    "Nota projetada subindo - você vê o progresso",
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
              <div className="text-[11px] uppercase tracking-wider font-bold text-destructive">
                Antes
              </div>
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
          <div
            className="absolute inset-0 bg-gradient-glow opacity-40 pointer-events-none"
            aria-hidden="true"
          />
          <div className="relative">
            <div className="flex items-center gap-2 mb-5">
              <div className="w-10 h-10 rounded-xl bg-gradient-cta flex items-center justify-center shadow-glow">
                <TrendingUp className="w-5 h-5 text-white" />
              </div>
              <div>
                <div className="text-[11px] uppercase tracking-wider font-bold text-primary">
                  Depois
                </div>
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
          <Link
            to="/diagnostico"
            data-track-cta="pain_primary"
            data-track-destination="/diagnostico"
          >
            Quero sair do escuro agora <ArrowRight className="w-5 h-5 ml-1" />
          </Link>
        </Button>
        <p className="text-xs text-muted-foreground mt-3">
          5 minutos · sem cadastro · resultado na hora
        </p>
      </div>
    </section>
  );
}

/* ---------------- SOLUTION ---------------- */
function Solution() {
  const steps = [
    {
      n: "01",
      icon: Brain,
      t: "Faça o teste de nível",
      d: "5 minutos respondendo perguntas inteligentes. Mapeamos exatamente o que você sabe e o que ainda precisa aprender.",
    },
    {
      n: "02",
      icon: Sparkles,
      t: "Seu plano é montado na hora",
      d: "Em segundos, montamos uma trilha personalizada com foco no que mais cai no ENEM e nas suas maiores fraquezas.",
    },
    {
      n: "03",
      icon: Rocket,
      t: "Estude com clareza todo dia",
      d: "Missões diárias gamificadas, simulados e revisões automáticas. Você só precisa abrir e seguir o caminho.",
    },
  ];
  return (
    <section
      id="como-funciona"
      data-track-section="solution"
      className="bg-gradient-card py-12 md:py-20 scroll-mt-20"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="text-center max-w-2xl mx-auto mb-14">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-semibold mb-4">
            COMO FUNCIONA
          </div>
          <h2 className="text-2xl sm:text-4xl font-bold">
            Um plano feito <span className="text-gradient">só pra você</span> em 3 passos
          </h2>
          <p className="text-muted-foreground mt-3">
            Chega de tentar adivinhar o que estudar. A gente te mostra o caminho exato.
          </p>
        </div>
        <div className="grid md:grid-cols-3 gap-5 mb-12">
          {steps.map((s) => (
            <Card
              key={s.n}
              className="p-7 relative overflow-hidden hover:shadow-glow transition-all"
            >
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
          <Button
            size="lg"
            className="bg-gradient-cta shadow-glow h-12 sm:h-14 px-6 sm:px-8"
            asChild
          >
            <Link
              to="/diagnostico"
              data-track-cta="solution_primary"
              data-track-destination="/diagnostico"
            >
              Fazer teste agora <ChevronRight className="w-5 h-5 ml-1" />
            </Link>
          </Button>
        </div>
      </div>
    </section>
  );
}

/* ---------------- BENEFITS ---------------- */
function Benefits() {
  const items = [
    {
      icon: Target,
      t: "Plano 100% personalizado",
      d: "Seu plano é único. Adaptado ao seu nível, ao seu ritmo e à sua meta de pontuação.",
    },
    {
      icon: BookOpen,
      t: "Foco no que mais cai",
      d: "Estudamos os últimos 10 anos do ENEM pra você não perder tempo com o que quase nunca aparece.",
    },
    {
      icon: Clock,
      t: "Economize horas por semana",
      d: "Diga adeus aos cronogramas genéricos. Aproveite cada minuto de estudo no que realmente importa.",
    },
    {
      icon: Trophy,
      t: "Gamificação que vicia",
      d: "XP, níveis, conquistas e ranking. Estudar vira hábito porque vira diversão.",
    },
    {
      icon: Zap,
      t: "Revisão automática",
      d: "Algoritmo de repetição espaçada revisa o que você esquece - sem você precisar pensar.",
    },
    {
      icon: ShieldCheck,
      t: "Acompanhamento real",
      d: "Veja sua nota projetada subir semana após semana. Saiba que está no caminho certo.",
    },
  ];
  return (
    <section
      id="recursos"
      data-track-section="benefits"
      className="max-w-7xl mx-auto px-4 sm:px-6 py-12 md:py-20 scroll-mt-20"
    >
      <div className="text-center max-w-2xl mx-auto mb-12">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-success/10 text-success text-xs font-semibold mb-4">
          O QUE VOCÊ GANHA
        </div>
        <h2 className="font-marketing uppercase italic text-3xl sm:text-4xl leading-tight">
          Feito para quem <span className="text-primary">quer mais</span>
        </h2>
        <p className="text-muted-foreground mt-3">
          Tudo pensado pra você passar - sem enrolação, sem achismo.
        </p>
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {items.map((it) => (
          <Card
            key={it.t}
            className="p-6 hover:shadow-glow hover:-translate-y-1 transition-all border-2 border-transparent hover:border-primary/20"
          >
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
          <Link
            to="/diagnostico"
            data-track-cta="benefits_primary"
            data-track-destination="/diagnostico"
          >
            Quero meu plano personalizado <ChevronRight className="w-5 h-5 ml-1" />
          </Link>
        </Button>
      </div>
    </section>
  );
}

/* ---------------- SOCIAL PROOF (sem números/depoimentos ainda) ---------------- */
function SocialProof() {
  const pillars = [
    {
      t: "Diagnóstico antes do plano",
      d: "Você responde um teste curto e o plano sai calibrado pelo seu nível atual - não por um modelo genérico.",
    },
    {
      t: "Rotina que cabe no seu dia",
      d: "Missões diárias curtas, com revisão espaçada, para manter constância mesmo em semana corrida.",
    },
    {
      t: "Foco no que mais pesa",
      d: "Prioridade para os conteúdos com maior peso na prova e maior distância entre sua nota atual e a meta.",
    },
    {
      t: "Progresso visível",
      d: "Acompanhe evolução por matéria, simulados e redações no mesmo lugar, sem planilha paralela.",
    },
  ];
  return (
    <section
      id="depoimentos"
      data-track-section="social_proof"
      className="bg-gradient-card py-12 md:py-20 scroll-mt-20"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-semibold mb-4">
            <Sparkles className="w-3 h-3" /> COMO A PROVAZ TE AJUDA
          </div>
          <h2 className="text-2xl sm:text-4xl font-bold">
            Método claro, do diagnóstico à <span className="text-gradient">prova</span>
          </h2>
          <p className="text-muted-foreground mt-3">Não é sorte. É plano.</p>
        </div>

        <div className="grid md:grid-cols-2 gap-5">
          {pillars.map((x) => (
            <Card key={x.t} className="p-6 hover:shadow-glow transition-all">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <div className="font-semibold">{x.t}</div>
                  <p className="text-sm text-muted-foreground mt-1">{x.d}</p>
                </div>
              </div>
            </Card>
          ))}
        </div>

        <div className="text-center mt-10">
          <Button
            size="lg"
            className="bg-gradient-cta shadow-glow h-12 sm:h-14 px-6 sm:px-8"
            asChild
          >
            <Link
              to="/diagnostico"
              data-track-cta="social_proof_primary"
              data-track-destination="/diagnostico"
            >
              Começar meu diagnóstico <ArrowRight className="w-5 h-5 ml-1" />
            </Link>
          </Button>
        </div>
      </div>
    </section>
  );
}

/* ---------------- URGENCY ---------------- */
function Urgency() {
  const steps = [
    { t: "Faça o diagnóstico", d: "Cerca de 5 minutos, sem cadastro para começar." },
    { t: "Receba seu plano", d: "Sequência de estudos calibrada pelo seu nível e pela sua meta." },
    { t: "Estude com constância", d: "Missões diárias curtas e revisões no tempo certo." },
    { t: "Acompanhe a evolução", d: "Simulados, redações e progresso por matéria em um só lugar." },
  ];
  return (
    <section data-track-section="urgency" className="max-w-5xl mx-auto px-4 sm:px-6 py-12 md:py-16">
      <Card className="p-6 md:p-12 border-2 border-primary/30 bg-gradient-card relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-glow opacity-30" />
        <div className="relative grid md:grid-cols-2 gap-6 md:gap-8 items-center">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-warning/15 text-warning-foreground text-xs font-semibold mb-4">
              <Flame className="w-3 h-3" /> COMECE HOJE
            </div>
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold mb-3">
              Todo dia sem plano é <span className="text-gradient">tempo perdido</span>
            </h2>
            <p className="text-muted-foreground">
              O ENEM não espera. Em poucos minutos você sai daqui sabendo exatamente por onde
              começar. <strong className="text-foreground">Comece agora.</strong>
            </p>
          </div>
          <div className="space-y-3">
            {steps.map((s, i) => (
              <div
                key={s.t}
                className="flex items-center gap-3 p-3 bg-card rounded-xl border border-border shadow-card"
              >
                <div className="w-9 h-9 rounded-full bg-primary/10 text-primary font-bold flex items-center justify-center shrink-0">
                  {i + 1}
                </div>
                <div className="flex-1">
                  <div className="text-sm font-semibold">{s.t}</div>
                  <div className="text-xs text-muted-foreground">{s.d}</div>
                </div>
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
    <section
      data-track-section="final_cta"
      className="max-w-7xl mx-auto px-4 sm:px-6 pb-12 md:pb-20"
    >
      <div className="bg-gradient-cta rounded-2xl md:rounded-3xl p-6 sm:p-10 md:p-16 text-center text-white shadow-glow relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-glow opacity-50" />
        <div className="relative">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 backdrop-blur text-xs font-semibold mb-5">
            <Users className="w-3 h-3" /> COMECE EM 5 MINUTOS
          </div>
          <h2 className="text-2xl sm:text-3xl md:text-5xl font-bold mb-4">
            Seu plano de aprovação está a <span>5 minutos</span> daqui.
          </h2>
          <p className="text-white/90 max-w-xl mx-auto mb-8 text-base sm:text-lg">
            Faça o teste agora. Seu plano fica pronto na hora.
          </p>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3">
            <Button
              size="lg"
              className="w-full sm:w-auto bg-white text-primary hover:bg-white/90 h-14 sm:h-16 px-6 sm:px-10 text-base font-bold animate-[pulse-glow_2.5s_ease-in-out_infinite]"
              asChild
            >
              <Link
                to="/diagnostico"
                data-track-cta="final_cta_primary"
                data-track-destination="/diagnostico"
              >
                Fazer teste agora <ChevronRight className="w-5 h-5 ml-1" />
              </Link>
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
            <span className="flex items-center gap-1">
              <CheckCircle2 className="w-4 h-4" /> 5 minutos
            </span>
            <span className="flex items-center gap-1">
              <CheckCircle2 className="w-4 h-4" /> Sem cartão
            </span>
            <span className="flex items-center gap-1">
              <CheckCircle2 className="w-4 h-4" /> Resultado na hora
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
