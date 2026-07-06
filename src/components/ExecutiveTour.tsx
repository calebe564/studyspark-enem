import { useEffect, useState } from "react";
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

/**
 * Tour guiado inicial para CEO e CMO.
 * Aparece na primeira vez que o executivo entra na área administrativa.
 */
export function ExecutiveTour() {
  const { primary, loading } = useRoles();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);

  const isExecutive = primary === "super_admin" || primary === "admin";
  const isCEO = primary === "super_admin";
  const storageKey = `norta:exec-tour-done:${user?.id ?? "anon"}`;

  useEffect(() => {
    if (loading || !isExecutive || !user) return;
    if (localStorage.getItem(storageKey)) return;
    const t = setTimeout(() => setOpen(true), 600);
    return () => clearTimeout(t);
  }, [loading, isExecutive, user, storageKey]);

  if (!open || !isExecutive) return null;

  const steps = isCEO ? CEO_STEPS : CMO_STEPS;
  const current = steps[step];
  const Icon = current.icon;
  const RoleIcon = isCEO ? Crown : Megaphone;
  const roleLabel = isCEO ? "CEO" : "CMO";
  const accent = isCEO
    ? "from-amber-400 to-fuchsia-500"
    : "from-fuchsia-400 to-blue-500";

  const close = (completed: boolean) => {
    if (completed) localStorage.setItem(storageKey, "1");
    setOpen(false);
  };

  const isLast = step === steps.length - 1;

  return (
    <div className="fixed inset-0 z-[100] grid place-items-center bg-black/70 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="relative w-full max-w-lg rounded-2xl border border-white/10 bg-[#0B0F19] shadow-2xl animate-in zoom-in-95 duration-300">
        <button
          onClick={() => close(true)}
          className="absolute top-3 right-3 p-1.5 rounded-md text-white/50 hover:text-white hover:bg-white/10 transition"
          aria-label="Fechar tour"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="p-6 pb-4">
          <div className="flex items-center gap-2 text-[10px] tracking-[0.25em] font-bold text-white/50">
            <Sparkles className="w-3 h-3" />
            TOUR GUIADO · {roleLabel}
          </div>
          <div className="mt-3 flex items-start gap-4">
            <div
              className={`w-12 h-12 rounded-xl bg-gradient-to-br ${accent} grid place-items-center shrink-0 shadow-lg`}
            >
              <Icon className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="font-display text-xl font-black text-white">
                {current.title}
              </h3>
              <p className="mt-1.5 text-sm text-white/70">{current.description}</p>
            </div>
          </div>

          <Link
            to={current.cta.to}
            onClick={() => close(true)}
            className={`mt-5 inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r ${accent} px-4 py-2 text-xs font-bold text-white hover:opacity-90 transition`}
          >
            {current.cta.label}
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="flex items-center gap-1.5 px-6 pb-2">
          {steps.map((_, i) => (
            <div
              key={i}
              className={`h-1 flex-1 rounded-full transition ${
                i === step
                  ? `bg-gradient-to-r ${accent}`
                  : i < step
                  ? "bg-white/40"
                  : "bg-white/10"
              }`}
            />
          ))}
        </div>

        <div className="flex items-center justify-between px-6 py-4 border-t border-white/5">
          <div className="flex items-center gap-1.5 text-[11px] text-white/40">
            <RoleIcon className="w-3.5 h-3.5" />
            Passo {step + 1} de {steps.length}
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => close(true)}
              className="px-3 py-1.5 text-[11px] font-bold text-white/50 hover:text-white transition"
            >
              Pular
            </button>
            {step > 0 && (
              <button
                onClick={() => setStep((s) => s - 1)}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-[11px] font-bold rounded-lg bg-white/[0.06] border border-white/10 text-white hover:bg-white/10 transition"
              >
                <ArrowLeft className="w-3 h-3" /> Voltar
              </button>
            )}
            {isLast ? (
              <button
                onClick={() => close(true)}
                className={`inline-flex items-center gap-1 px-3 py-1.5 text-[11px] font-bold rounded-lg bg-gradient-to-r ${accent} text-white hover:opacity-90 transition`}
              >
                Concluir <Check className="w-3 h-3" />
              </button>
            ) : (
              <button
                onClick={() => setStep((s) => s + 1)}
                className={`inline-flex items-center gap-1 px-3 py-1.5 text-[11px] font-bold rounded-lg bg-gradient-to-r ${accent} text-white hover:opacity-90 transition`}
              >
                Próximo <ArrowRight className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
