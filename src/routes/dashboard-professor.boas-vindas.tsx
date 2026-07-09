import { createFileRoute, Link } from "@tanstack/react-router";
import { RoleGuard } from "@/components/RoleGuard";
import { useRoles } from "@/hooks/useRoles";
import { useEffect, useState } from "react";
import {
  GraduationCap,
  CheckCircle2,
  Circle,
  Sparkles,
  UserCog,
  Users,
  Radio,
  BookOpen,
  ShieldCheck,
  ArrowRight,
  PartyPopper,
} from "lucide-react";
import { TeacherLayout } from "@/components/layouts/TeacherLayout";

export const Route = createFileRoute("/dashboard-professor/boas-vindas")({
  component: TeacherOnboarding,
  head: () => ({
    meta: [
      { title: "Bem-vindo, Professor · PROVAZ" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
});

type Step = {
  id: string;
  title: string;
  description: string;
  icon: typeof UserCog;
  to: string;
  cta: string;
};

const STEPS: Step[] = [
  {
    id: "profile",
    title: "Complete seu perfil público",
    description:
      "Adicione foto, bio curta e suas especialidades — é o que os alunos veem antes de entrar na sua turma.",
    icon: UserCog,
    to: "/dashboard-professor",
    cta: "Editar perfil",
  },
  {
    id: "class",
    title: "Crie sua primeira turma",
    description:
      "Gere um código de convite e compartilhe com seus alunos para começar a lecionar.",
    icon: Users,
    to: "/dashboard-professor/turmas",
    cta: "Criar turma",
  },
  {
    id: "live",
    title: "Agende uma live de boas-vindas",
    description:
      "Marque uma aula ao vivo para apresentar o cronograma. Gravações e resumo por IA ficam salvos automaticamente.",
    icon: Radio,
    to: "/dashboard-professor/lives",
    cta: "Agendar live",
  },
  {
    id: "content",
    title: "Publique sua primeira aula",
    description:
      "Suba videoaulas, materiais e listas de exercícios para complementar suas turmas.",
    icon: BookOpen,
    to: "/admin/conteudo",
    cta: "Adicionar aula",
  },
  {
    id: "rules",
    title: "Leia as diretrizes do professor",
    description:
      "Boas práticas pedagógicas, política de conteúdo e regras de pagamento da PROVAZ.",
    icon: ShieldCheck,
    to: "/dashboard-professor",
    cta: "Ver diretrizes",
  },
];

const STORAGE_KEY = "norta:teacher-onboarding:v1";

function TeacherOnboarding() {
  return (
    <RoleGuard allow={["super_admin", "admin", "teacher"]}>
      <OnboardingContent />
    </RoleGuard>
  );
}

function OnboardingContent() {
  const { user } = useRoles();
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setChecked(JSON.parse(raw));
    } catch {
      /* ignore */
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(checked));
    } catch {
      /* ignore */
    }
  }, [checked, loaded]);

  const toggle = (id: string) =>
    setChecked((prev) => ({ ...prev, [id]: !prev[id] }));

  const done = STEPS.filter((s) => checked[s.id]).length;
  const total = STEPS.length;
  const progress = Math.round((done / total) * 100);
  const isComplete = done === total;

  const displayName =
    (user?.user_metadata?.display_name as string | undefined) ??
    user?.email?.split("@")[0] ??
    "Professor";

  return (
    <main className="min-h-screen bg-[#070A14] text-white">
      <div className="max-w-4xl mx-auto px-6 py-10 space-y-10">
        {/* Hero */}
        <section className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-emerald-500/15 via-cyan-500/10 to-fuchsia-500/15 p-8 sm:p-10">
          <div className="absolute -top-16 -right-16 w-64 h-64 rounded-full bg-emerald-400/20 blur-3xl" />
          <div className="relative space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-400/15 border border-emerald-300/30 text-[11px] tracking-[0.25em] font-bold text-emerald-300">
              <Sparkles className="w-3.5 h-3.5" />
              CADASTRO APROVADO
            </div>
            <h1 className="text-3xl sm:text-4xl font-display font-bold leading-tight">
              Bem-vindo(a) à PROVAZ,{" "}
              <span className="bg-gradient-to-r from-emerald-300 to-cyan-300 bg-clip-text text-transparent">
                {displayName}
              </span>
              !
            </h1>
            <p className="text-white/70 max-w-2xl">
              Estamos muito felizes em ter você no nosso time de educadores.
              Antes de começar a impactar a vida dos seus alunos, siga este
              checklist rápido de primeiro acesso ao Painel do Professor.
            </p>
            <div className="flex items-center gap-4 pt-2">
              <div className="flex-1 h-2 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-emerald-400 to-cyan-400 transition-all duration-500"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <span className="text-xs font-semibold text-white/70 tabular-nums">
                {done}/{total} concluídos
              </span>
            </div>
          </div>
        </section>

        {/* Instructions */}
        <section className="grid sm:grid-cols-3 gap-4">
          <InstructionCard
            n={1}
            title="Explore seu painel"
            desc="Conheça as áreas de turmas, lives, aulas e desempenho."
          />
          <InstructionCard
            n={2}
            title="Configure suas turmas"
            desc="Crie turmas e convide seus alunos com um código único."
          />
          <InstructionCard
            n={3}
            title="Comece a ensinar"
            desc="Agende lives, suba conteúdo e acompanhe o progresso."
          />
        </section>

        {/* Checklist */}
        <section className="space-y-4">
          <header className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-display font-bold">
                Checklist de primeiro acesso
              </h2>
              <p className="text-sm text-white/50 mt-1">
                Marque cada item conforme avançar. Seu progresso é salvo
                automaticamente neste dispositivo.
              </p>
            </div>
          </header>

          <ul className="space-y-3">
            {STEPS.map((step) => {
              const isDone = !!checked[step.id];
              const Icon = step.icon;
              return (
                <li
                  key={step.id}
                  className={`group flex flex-col sm:flex-row sm:items-center gap-4 p-4 sm:p-5 rounded-2xl border transition ${
                    isDone
                      ? "bg-emerald-400/[0.06] border-emerald-400/30"
                      : "bg-white/[0.03] border-white/10 hover:border-white/25"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggle(step.id)}
                    aria-pressed={isDone}
                    aria-label={
                      isDone
                        ? `Desmarcar ${step.title}`
                        : `Marcar ${step.title} como concluído`
                    }
                    className="shrink-0 self-start sm:self-center"
                  >
                    {isDone ? (
                      <CheckCircle2 className="w-7 h-7 text-emerald-400" />
                    ) : (
                      <Circle className="w-7 h-7 text-white/30 group-hover:text-white/60 transition" />
                    )}
                  </button>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <Icon className="w-4 h-4 text-cyan-300" />
                      <h3
                        className={`font-semibold ${
                          isDone ? "line-through text-white/60" : ""
                        }`}
                      >
                        {step.title}
                      </h3>
                    </div>
                    <p className="text-sm text-white/60 mt-1">
                      {step.description}
                    </p>
                  </div>

                  <Link
                    to={step.to as never}
                    className="shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white/[0.06] border border-white/10 text-sm font-medium hover:bg-white/[0.1] hover:border-white/25 transition"
                  >
                    {step.cta}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>

        {/* Completion banner */}
        {isComplete && (
          <section className="rounded-2xl border border-emerald-400/40 bg-emerald-400/10 p-6 flex items-start gap-4">
            <PartyPopper className="w-6 h-6 text-emerald-300 shrink-0 mt-0.5" />
            <div>
              <h3 className="font-display font-bold text-lg">
                Tudo pronto! Você concluiu a integração.
              </h3>
              <p className="text-sm text-white/70 mt-1">
                Agora é só ensinar. Bons trabalhos, professor!
              </p>
            </div>
          </section>
        )}

        {/* Footer CTA */}
        <section className="flex flex-col sm:flex-row items-center justify-between gap-4 p-6 rounded-2xl bg-white/[0.03] border border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-400 to-cyan-500 grid place-items-center">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div>
              <div className="font-semibold text-sm">
                Pronto para começar?
              </div>
              <div className="text-xs text-white/50">
                Acesse seu painel completo a qualquer momento.
              </div>
            </div>
          </div>
          <Link
            to="/dashboard-professor"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-500 text-[#070A14] font-semibold text-sm hover:opacity-90 transition"
          >
            Ir para o painel
            <ArrowRight className="w-4 h-4" />
          </Link>
        </section>
      </div>
    </main>
  );
}

function InstructionCard({
  n,
  title,
  desc,
}: {
  n: number;
  title: string;
  desc: string;
}) {
  return (
    <div className="p-5 rounded-2xl bg-white/[0.03] border border-white/10">
      <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-emerald-400/30 to-cyan-400/30 grid place-items-center text-sm font-bold text-emerald-300 mb-3">
        {n}
      </div>
      <div className="font-semibold text-sm">{title}</div>
      <div className="text-xs text-white/55 mt-1">{desc}</div>
    </div>
  );
}
