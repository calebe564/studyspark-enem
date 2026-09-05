import { createFileRoute, Link, Navigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useState, lazy, Suspense } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/hooks/useAuth";
import { useSubscription } from "@/hooks/useSubscription";
import { AREAS } from "@/lib/studyPlan";
import zuriHeroIcon from "@/assets/zuri-hero-icon.png";
import { trackCta, trackFunnelStep, trackSectionView } from "@/lib/analytics";
import {
  ChevronRight,
  Trophy,
  Zap,
  Target,
  Brain,
  Clock,
  CheckCircle2,
  Rocket,
  BookOpen,
  ShieldCheck,
  CalendarClock,
  ArrowRight,
  Sparkles,
} from "lucide-react";

/** Data alvo do ENEM (1º dia) - ajuste conforme o edital oficial. */
const ENEM_TARGET = new Date("2026-11-08T13:00:00-03:00");
function daysUntilEnem() {
  const diff = ENEM_TARGET.getTime() - Date.now();
  return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
}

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
  const stayOnLanding = useRouterState({
    select: (s) => "home" in ((s.location.search as Record<string, unknown>) ?? {}),
  });
  const [showUpsell, setShowUpsell] = useState(false);
  const [showStart, setShowStart] = useState(false);
  const [startSource, setStartSource] = useState<string>("landing_start_now");

  useEffect(() => {
    if (!authLoading && !user) {
      trackFunnelStep("landing_view", { context: "geral", source: "landing" });
    }
  }, [authLoading, user]);

  useEffect(() => {
    if (typeof document === "undefined") return;
    const main = document.getElementById("main-content");
    if (!main) return;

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

  // `?home=1` permite que um usuário logado (inclusive com trial expirada)
  // veja a landing sem ser jogado de volta para o dashboard bloqueado.
  if (!authLoading && user && !stayOnLanding) {
    return <Navigate to="/dashboard" replace />;
  }

  const isLoadingStatus = authLoading || (!!user && subLoading);

  return (
    <div className="lp-root min-h-screen pb-24 sm:pb-0">
      <Navbar />
      <main id="main-content">
        <StatusBanner loading={isLoadingStatus} user={user} isActive={isActive} />
        <Hero />
        <DiagnosticStrip />
        <Pillars />
        <Method />
        <Contrast />
        <Benefits />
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
  if (!loading && !user) return null;

  return (
    <section
      aria-label="Status da sua conta"
      aria-busy={loading || undefined}
      aria-live="polite"
      className="border-b border-border bg-surface-muted"
    >
      <div className="max-w-6xl mx-auto px-6 py-3 flex items-center justify-between gap-4 min-h-[52px]">
        {loading ? (
          <>
            <div className="flex items-center gap-3 min-w-0">
              <Skeleton className="w-8 h-8 rounded-full shrink-0" />
              <div className="space-y-1.5 min-w-0">
                <Skeleton className="h-3.5 w-32 sm:w-44" />
                <Skeleton className="h-3 w-20 sm:w-28" />
              </div>
            </div>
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
    const onScroll = () => setVisible(window.scrollY > 420);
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
      <div className="pointer-events-auto max-w-2xl mx-auto rounded-full bg-card border border-border shadow-lg pl-5 pr-2 py-2 flex items-center gap-4">
        <div className="min-w-0 flex-1">
          <div className="font-semibold text-sm leading-tight truncate">
            Descubra seu nível em 5 minutos
          </div>
          <div className="text-xs text-muted-foreground truncate">
            Sem cadastro · resultado na hora
          </div>
        </div>
        <Button className="rounded-full h-11 px-6 font-bold shrink-0" asChild>
          <Link to="/diagnostico" data-track-cta="sticky_cta" data-track-destination="/diagnostico">
            Começar
          </Link>
        </Button>
      </div>
    </div>
  );
}

/* ---------------- HERO ---------------- */
function RotatingArea() {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setIndex((i) => (i + 1) % AREAS.length), 2400);
    return () => clearInterval(id);
  }, []);
  return (
    <motion.span layout className="inline-block align-bottom overflow-hidden text-left">
      <AnimatePresence mode="wait">
        <motion.span
          key={AREAS[index].key}
          initial={{ y: 18, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -18, opacity: 0 }}
          transition={{ type: "spring", stiffness: 300, damping: 28 }}
          className="block whitespace-nowrap font-semibold text-foreground"
        >
          {AREAS[index].name}
        </motion.span>
      </AnimatePresence>
    </motion.span>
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
    <section data-track-section="hero" className="relative px-6 pt-14 pb-20 md:pt-24 md:pb-28">
      <div className="max-w-5xl mx-auto text-center">
        <div className="flex flex-col items-center gap-2 mb-8">
          <span className="lp-kicker text-[color:var(--lp-orange)]">Aprovação levada a sério</span>
          <span className="lp-script text-2xl sm:text-3xl text-[color:var(--lp-violet)] -rotate-2">
            o futuro começa com o plano certo
          </span>
        </div>

        <div className="relative inline-block">
          <h1 className="text-5xl sm:text-7xl md:text-8xl font-extrabold leading-[0.92] text-foreground">
            O plano <span className="lp-underline text-[color:var(--lp-blue)] italic">certo</span>
            <br />
            para sua melhor nota
          </h1>

          <img
            src={zuriHeroIcon}
            alt="Zuri, a mascote da PROVAZ"
            width={857}
            height={900}
            className="pointer-events-none absolute hidden md:block w-36 lg:w-48 h-auto -top-20 -right-28 lg:-right-48 rotate-6 drop-shadow-xl"
          />
        </div>

        <p className="max-w-2xl mx-auto mt-8 text-lg sm:text-xl text-muted-foreground leading-relaxed">
          O PROVAZ é o cursinho feito por quem entende de aprovação. Em 5 minutos você descobre o
          que falta em{" "}<RotatingArea />{" "}<span className="inline-block">pra passar no ENEM.</span>
        </p>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-4 pt-10">
          <Button size="lg" className="rounded-full h-14 px-9 text-base font-bold" asChild>
            <Link
              to="/diagnostico"
              data-track-cta="hero_primary"
              data-track-destination="/diagnostico"
            >
              Começar diagnóstico gratuito
            </Link>
          </Button>
          <Button
            size="lg"
            variant="outline"
            className="rounded-full h-14 px-9 text-base font-bold border-2 border-primary text-primary hover:bg-secondary"
            asChild
          >
            <Link to="/pricing">Ver planos</Link>
          </Button>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 pt-7 text-sm text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4" /> Sem cadastro
          </span>
          <span className="flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4" /> Grátis para começar
          </span>
          <span className="flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4" /> Cancela quando quiser
          </span>
          {days !== null && (
            <span className="flex items-center gap-1.5">
              <CalendarClock className="w-4 h-4" />
              <strong className="text-foreground tabular-nums">{days}</strong> dias até o ENEM
            </span>
          )}
        </div>
      </div>
    </section>
  );
}

/* ---------------- FAIXA DE DIAGNÓSTICO ---------------- */
function DiagnosticStrip() {
  return (
    <section data-track-section="live_counter" className="px-6 pb-6">
      <div className="max-w-6xl mx-auto">
        <div className="lp-rule mb-10" />
        <div className="flex flex-col md:flex-row items-center justify-between gap-6 text-center md:text-left">
          <div>
            <h2 className="text-2xl sm:text-3xl font-extrabold">
              Quer saber onde você está errando?
            </h2>
            <p className="text-muted-foreground mt-2">
              O diagnóstico gratuito leva 5 minutos e mostra seu nível na hora.
            </p>
          </div>
          <Link
            to="/diagnostico"
            data-track-cta="strip_primary"
            data-track-destination="/diagnostico"
            className="group flex items-center gap-3 font-bold text-[color:var(--lp-orange)]"
          >
            Fazer agora
            <span className="w-10 h-10 rounded-full bg-accent flex items-center justify-center transition-transform group-hover:translate-x-1">
              <ArrowRight className="w-5 h-5" />
            </span>
          </Link>
        </div>
        <div className="lp-rule mt-10" />
      </div>
    </section>
  );
}

/* ---------------- PILARES (cartões editoriais) ---------------- */
function Pillars() {
  const cards = [
    {
      tint: "lp-tint-blue",
      kicker: "Método adaptativo",
      kickerColor: "var(--lp-blue)",
      icon: Target,
      title: "Diagnóstico preciso.",
      text: "Saiba exatamente onde você está e o que falta para chegar no curso dos seus sonhos.",
    },
    {
      tint: "lp-tint-violet",
      kicker: "Estudo dirigido",
      kickerColor: "var(--lp-violet)",
      icon: BookOpen,
      title: "Estudo sem enrolação.",
      text: "Missões diárias curtas, focadas no que mais cai na prova e nas suas maiores lacunas.",
    },
    {
      tint: "lp-tint-sand",
      kicker: "Progresso visível",
      kickerColor: "var(--lp-orange)",
      icon: Rocket,
      title: "Você vê a evolução.",
      text: "Simulados, redações e desempenho por matéria no mesmo lugar, semana após semana.",
    },
  ];
  return (
    <section
      id="recursos"
      data-track-section="benefits_cards"
      className="px-6 py-16 md:py-24 scroll-mt-20"
    >
      <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-10 md:gap-12">
        {cards.map((c) => (
          <article key={c.title} className="flex flex-col gap-6">
            <div
              className={`w-full aspect-[4/3] rounded-3xl border border-border flex items-center justify-center ${c.tint}`}
            >
              <c.icon className="w-14 h-14" style={{ color: c.kickerColor }} strokeWidth={1.4} />
            </div>
            <div className="space-y-3">
              <span className="lp-kicker block" style={{ color: c.kickerColor }}>
                {c.kicker}
              </span>
              <h3 className="text-2xl sm:text-3xl font-extrabold">{c.title}</h3>
              <p className="text-muted-foreground leading-relaxed">{c.text}</p>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

/* ---------------- MÉTODO (3 passos numerados) ---------------- */
function Method() {
  const steps = [
    {
      n: "1",
      t: "Avalie",
      d: "Um teste curto mapeia seu nível real em cada área do ENEM. Sem cadastro para começar.",
    },
    {
      n: "2",
      t: "Aprenda",
      d: "Seu plano sai calibrado na hora: rotina diária curta, com revisão no tempo certo.",
    },
    {
      n: "3",
      t: "Conquiste",
      d: "Simulados e redações acompanham sua nota projetada até o dia da prova.",
    },
  ];
  return (
    <section
      id="como-funciona"
      data-track-section="solution"
      className="px-6 py-16 md:py-24 bg-surface-muted border-y border-border scroll-mt-20"
    >
      <div className="max-w-6xl mx-auto">
        <div className="max-w-2xl mb-16">
          <span className="lp-script text-2xl text-[color:var(--lp-violet)] block mb-2">
            do zero à prova
          </span>
          <h2 className="text-4xl sm:text-5xl font-extrabold leading-tight">Como funciona</h2>
          <p className="text-muted-foreground mt-4 text-lg">
            O caminho mais curto entre você e a universidade — sem cronograma genérico.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-12">
          {steps.map((s) => (
            <div key={s.n}>
              <div
                className="text-7xl font-extrabold mb-5 leading-none"
                style={{ color: "color-mix(in oklab, var(--lp-blue) 18%, transparent)" }}
              >
                {s.n}
              </div>
              <h3 className="text-2xl font-extrabold mb-3">{s.t}</h3>
              <p className="text-muted-foreground leading-relaxed">{s.d}</p>
            </div>
          ))}
        </div>

        <div className="mt-14">
          <Button size="lg" className="rounded-full h-14 px-9 font-bold" asChild>
            <Link
              to="/diagnostico"
              data-track-cta="solution_primary"
              data-track-destination="/diagnostico"
            >
              Fazer o teste agora <ChevronRight className="w-5 h-5 ml-1" />
            </Link>
          </Button>
        </div>
      </div>
    </section>
  );
}

/* ---------------- CONTRASTE (antes / depois, editorial) ---------------- */
function Contrast() {
  const antes = [
    "Abre o caderno e não sabe por onde começar",
    "Estuda horas e a nota do simulado não sobe",
    "Cronograma genérico que ninguém segue",
    "Estuda o que 'acha' que cai — e erra o foco",
  ];
  const depois = [
    "Sabe exatamente o que estudar hoje e amanhã",
    "Missões diárias nas suas maiores lacunas",
    "Plano pelo seu nível real, ajustado toda semana",
    "Foco no que mais pesa na prova, sem perder tempo",
  ];
  return (
    <section data-track-section="pain" className="px-6 py-16 md:py-24">
      <div className="max-w-6xl mx-auto grid md:grid-cols-2 gap-14 md:gap-20 items-center">
        <div>
          <span className="lp-kicker text-[color:var(--lp-orange)] block mb-3">A diferença</span>
          <h2 className="text-4xl sm:text-5xl font-extrabold leading-tight mb-5">
            Menos ansiedade,
            <br />
            mais resultado.
          </h2>
          <p className="text-muted-foreground text-lg leading-relaxed mb-8">
            Trocamos o caos de dezenas de apostilas por um caminho claro. Você para de adivinhar e
            começa a avançar.
          </p>
          <Button size="lg" className="rounded-full h-14 px-9 font-bold" asChild>
            <Link
              to="/diagnostico"
              data-track-cta="pain_primary"
              data-track-destination="/diagnostico"
            >
              Quero meu plano <ArrowRight className="w-5 h-5 ml-1" />
            </Link>
          </Button>
        </div>

        <div className="grid gap-6">
          <div className="rounded-3xl border border-border bg-card p-7">
            <span className="lp-kicker text-muted-foreground block mb-4">Estudando no escuro</span>
            <ul className="space-y-3">
              {antes.map((t) => (
                <li key={t} className="flex gap-3 text-muted-foreground">
                  <span aria-hidden="true" className="mt-2 h-1.5 w-1.5 rounded-full bg-border-strong shrink-0" />
                  <span className="text-sm">{t}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-3xl border-2 border-primary/25 bg-card p-7">
            <span className="lp-kicker text-[color:var(--lp-blue)] block mb-4">
              Com plano da PROVAZ
            </span>
            <ul className="space-y-3">
              {depois.map((t) => (
                <li key={t} className="flex gap-3">
                  <CheckCircle2 className="w-4 h-4 mt-0.5 text-success shrink-0" />
                  <span className="text-sm text-foreground">{t}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------------- BENEFÍCIOS (lista editorial) ---------------- */
function Benefits() {
  const items = [
    {
      icon: Target,
      t: "Plano 100% personalizado",
      d: "Único para você: adaptado ao seu nível, ao seu ritmo e à sua meta de pontuação.",
    },
    {
      icon: BookOpen,
      t: "Foco no que mais cai",
      d: "Estudamos os últimos 10 anos do ENEM para você não perder tempo com o improvável.",
    },
    {
      icon: Clock,
      t: "Economize horas por semana",
      d: "Cada minuto de estudo aplicado no que realmente move a sua nota.",
    },
    {
      icon: Trophy,
      t: "Constância que vira hábito",
      d: "XP, níveis e conquistas para você manter o ritmo mesmo em semana corrida.",
    },
    {
      icon: Zap,
      t: "Revisão automática",
      d: "Repetição espaçada devolve na hora certa o conteúdo que você tende a esquecer.",
    },
    {
      icon: Brain,
      t: "Acompanhamento real",
      d: "Nota projetada, evolução por matéria e correções de redação no mesmo painel.",
    },
  ];
  return (
    <section
      id="depoimentos"
      data-track-section="benefits"
      className="px-6 py-16 md:py-24 bg-surface-muted border-y border-border scroll-mt-20"
    >
      <div className="max-w-5xl mx-auto">
        <div className="max-w-2xl mb-14">
          <span className="lp-script text-2xl text-[color:var(--lp-orange)] block mb-2">
            o que você ganha
          </span>
          <h2 className="text-4xl sm:text-5xl font-extrabold leading-tight">
            Feito para quem quer mais.
          </h2>
        </div>
        <div className="grid sm:grid-cols-2 gap-x-14 gap-y-10">
          {items.map((it) => (
            <div key={it.t} className="flex gap-5">
              <it.icon
                className="w-7 h-7 shrink-0 text-[color:var(--lp-blue)]"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              <div>
                <h3 className="font-bold text-lg mb-1">{it.t}</h3>
                <p className="text-muted-foreground leading-relaxed">{it.d}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------------- CTA FINAL ---------------- */
function FinalCTA() {
  return (
    <section data-track-section="final_cta" className="px-6 py-20 md:py-28">
      <div className="max-w-4xl mx-auto text-center">
        <span className="lp-script text-2xl text-[color:var(--lp-violet)] block mb-3">
          bora começar?
        </span>
        <h2 className="text-4xl sm:text-6xl font-extrabold leading-[0.95]">
          Seu plano de aprovação está a{" "}
          <span className="lp-underline text-[color:var(--lp-blue)]">5 minutos</span> daqui.
        </h2>
        <p className="text-muted-foreground text-lg mt-6 max-w-xl mx-auto">
          Faça o teste agora. Seu plano fica pronto na hora, sem cartão de crédito.
        </p>
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-4 mt-10">
          <Button size="lg" className="rounded-full h-14 px-9 text-base font-bold" asChild>
            <Link
              to="/diagnostico"
              data-track-cta="final_cta_primary"
              data-track-destination="/diagnostico"
            >
              Fazer teste agora
            </Link>
          </Button>
          <Button
            type="button"
            size="lg"
            variant="outline"
            className="rounded-full h-14 px-9 text-base font-bold border-2 border-primary text-primary hover:bg-secondary"
            data-open-start-modal="final_cta_start_now"
          >
            <Sparkles className="w-5 h-5 mr-2" />
            Começar agora
          </Button>
        </div>
      </div>
    </section>
  );
}
