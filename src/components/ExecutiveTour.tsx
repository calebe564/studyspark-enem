import { useEffect, useId, useRef, useState } from "react";
import {
  Crown, Megaphone, X, ArrowRight, ArrowLeft, Check,
  Users, BarChart3, Settings, MegaphoneIcon, Target, LineChart, Sparkles,
  type LucideIcon,
} from "lucide-react";
import { Link } from "@tanstack/react-router";
import { useRoles } from "@/hooks/useRoles";
import { useAuth } from "@/hooks/useAuth";

type Step = {
  title: string;
  description: string;
  icon: LucideIcon;
  cta: { label: string; to: string };
};

const CEO_STEPS: Step[] = [
  {
    title: "Visão geral em tempo real",
    description:
      "Acompanhe MRR, novos cadastros, retenção e saúde do negócio direto do painel executivo.",
    icon: LineChart,
    cta: { label: "Abrir painel", to: "/admin" },
  },
  {
    title: "Gestão de usuários e cargos",
    description:
      "Promova administradores, gerencie permissões e revise contas ativas em um só lugar.",
    icon: Users,
    cta: { label: "Gerenciar usuários", to: "/admin/usuarios" },
  },
  {
    title: "Analytics e relatórios",
    description:
      "Explore métricas de produto, conversão e crescimento com filtros por período.",
    icon: BarChart3,
    cta: { label: "Ver analytics", to: "/admin/analytics" },
  },
  {
    title: "Configurações globais",
    description:
      "Ajuste preferências da plataforma, integrações e políticas de acesso.",
    icon: Settings,
    cta: { label: "Abrir configurações", to: "/admin/configuracoes" },
  },
];

const CMO_STEPS: Step[] = [
  {
    title: "Hub de Marketing",
    description:
      "Central de campanhas, criativos e funis. Ponto de partida para toda operação de marca.",
    icon: MegaphoneIcon,
    cta: { label: "Abrir hub", to: "/admin/marketing" },
  },
  {
    title: "Campanhas e funis",
    description:
      "Crie, acompanhe e otimize campanhas com métricas de aquisição e conversão.",
    icon: Target,
    cta: { label: "Ver campanhas", to: "/admin/marketing" },
  },
  {
    title: "Analytics de marketing",
    description:
      "Monitore tráfego, CTR, CAC e desempenho por canal em tempo real.",
    icon: LineChart,
    cta: { label: "Ver analytics", to: "/admin/analytics" },
  },
  {
    title: "Comunicação com usuários",
    description:
      "Gerencie mensagens, anúncios e engajamento com a base de alunos.",
    icon: Users,
    cta: { label: "Ver usuários", to: "/admin/usuarios" },
  },
];

const FOCUSABLE =
  'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

/**
 * Tour guiado inicial para CEO e CMO.
 * Acessível: dialog modal com focus trap, Esc para fechar, setas para
 * navegar entre passos e aria-live para anunciar mudanças de conteúdo.
 */
export function ExecutiveTour() {
  const { primary, loading } = useRoles();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const dialogRef = useRef<HTMLDivElement>(null);
  const previouslyFocused = useRef<HTMLElement | null>(null);
  const titleId = useId();
  const descId = useId();

  const isExecutive = primary === "super_admin" || primary === "admin";
  const isCEO = primary === "super_admin";
  const storageKey = `norta:exec-tour-done:${user?.id ?? "anon"}`;

  useEffect(() => {
    if (loading || !isExecutive || !user) return;
    if (localStorage.getItem(storageKey)) return;
    const t = setTimeout(() => setOpen(true), 600);
    return () => clearTimeout(t);
  }, [loading, isExecutive, user, storageKey]);

  const steps = isCEO ? CEO_STEPS : CMO_STEPS;

  const close = (completed: boolean) => {
    if (completed) localStorage.setItem(storageKey, "1");
    setOpen(false);
  };

  // Focus management + body scroll lock while open
  useEffect(() => {
    if (!open) return;
    previouslyFocused.current = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    // Focus first focusable inside the dialog
    const raf = requestAnimationFrame(() => {
      const first = dialogRef.current?.querySelector<HTMLElement>(FOCUSABLE);
      first?.focus();
    });

    return () => {
      cancelAnimationFrame(raf);
      document.body.style.overflow = prevOverflow;
      previouslyFocused.current?.focus?.();
    };
  }, [open]);

  // Keyboard: Esc closes, Tab traps, ArrowLeft/Right navigate steps
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        close(true);
        return;
      }
      if (e.key === "ArrowRight") {
        setStep((s) => Math.min(s + 1, steps.length - 1));
        return;
      }
      if (e.key === "ArrowLeft") {
        setStep((s) => Math.max(s - 1, 0));
        return;
      }
      if (e.key === "Tab" && dialogRef.current) {
        const nodes = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)
        ).filter((n) => !n.hasAttribute("disabled"));
        if (nodes.length === 0) return;
        const first = nodes[0];
        const last = nodes[nodes.length - 1];
        const active = document.activeElement as HTMLElement | null;
        if (e.shiftKey && active === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && active === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, steps.length]);

  if (!open || !isExecutive) return null;

  const current = steps[step];
  const Icon = current.icon;
  const RoleIcon = isCEO ? Crown : Megaphone;
  const roleLabel = isCEO ? "CEO" : "CMO";
  const accent = isCEO
    ? "from-amber-400 to-fuchsia-500"
    : "from-fuchsia-400 to-blue-500";
  const isLast = step === steps.length - 1;

  return (
    <div
      className="fixed inset-0 z-[100] grid place-items-center bg-black/70 backdrop-blur-sm p-4 animate-in fade-in duration-200"
      onClick={() => close(true)}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-lg rounded-2xl border border-white/10 bg-[#0B0F19] shadow-2xl animate-in zoom-in-95 duration-300 focus:outline-none"
      >
        <button
          onClick={() => close(true)}
          className="absolute top-3 right-3 p-1.5 rounded-md text-white/70 hover:text-white hover:bg-white/10 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B0F19]"
          aria-label="Fechar tour guiado"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>

        <div className="p-6 pb-4">
          <div className="flex items-center gap-2 text-[10px] tracking-[0.25em] font-bold text-white/60">
            <Sparkles className="w-3 h-3" aria-hidden="true" />
            <span>TOUR GUIADO · {roleLabel}</span>
          </div>
          <div
            className="mt-3 flex items-start gap-4"
            aria-live="polite"
            aria-atomic="true"
          >
            <div
              className={`w-12 h-12 rounded-xl bg-gradient-to-br ${accent} grid place-items-center shrink-0 shadow-lg`}
              aria-hidden="true"
            >
              <Icon className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0 flex-1">
              <h2 id={titleId} className="font-display text-xl font-black text-white">
                {current.title}
              </h2>
              <p id={descId} className="mt-1.5 text-sm text-white/80">
                {current.description}
              </p>
            </div>
          </div>

          <Link
            to={current.cta.to}
            onClick={() => close(true)}
            className={`mt-5 inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r ${accent} px-4 py-2 text-xs font-bold text-white hover:opacity-90 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B0F19]`}
          >
            {current.cta.label}
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>

        <div
          className="flex items-center gap-1.5 px-6 pb-2"
          role="progressbar"
          aria-label={`Progresso do tour: passo ${step + 1} de ${steps.length}`}
          aria-valuemin={1}
          aria-valuemax={steps.length}
          aria-valuenow={step + 1}
        >
          {steps.map((_, i) => (
            <div
              key={i}
              aria-hidden="true"
              className={`h-1 flex-1 rounded-full transition ${
                i === step
                  ? `bg-gradient-to-r ${accent}`
                  : i < step
                  ? "bg-white/50"
                  : "bg-white/15"
              }`}
            />
          ))}
        </div>

        <div className="flex items-center justify-between px-6 py-4 border-t border-white/5">
          <div className="flex items-center gap-1.5 text-[11px] text-white/60">
            <RoleIcon className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              Passo {step + 1} de {steps.length}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => close(true)}
              className="px-3 py-1.5 text-[11px] font-bold text-white/70 hover:text-white transition rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B0F19]"
            >
              Pular
            </button>
            <button
              onClick={() => setStep((s) => s - 1)}
              disabled={step === 0}
              aria-label="Passo anterior"
              className="inline-flex items-center gap-1 px-3 py-1.5 text-[11px] font-bold rounded-lg bg-white/[0.06] border border-white/10 text-white hover:bg-white/10 transition disabled:opacity-40 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B0F19]"
            >
              <ArrowLeft className="w-3 h-3" aria-hidden="true" /> Voltar
            </button>
            {isLast ? (
              <button
                onClick={() => close(true)}
                className={`inline-flex items-center gap-1 px-3 py-1.5 text-[11px] font-bold rounded-lg bg-gradient-to-r ${accent} text-white hover:opacity-90 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B0F19]`}
              >
                Concluir <Check className="w-3 h-3" aria-hidden="true" />
              </button>
            ) : (
              <button
                onClick={() => setStep((s) => s + 1)}
                aria-label="Próximo passo"
                className={`inline-flex items-center gap-1 px-3 py-1.5 text-[11px] font-bold rounded-lg bg-gradient-to-r ${accent} text-white hover:opacity-90 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B0F19]`}
              >
                Próximo <ArrowRight className="w-3 h-3" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
