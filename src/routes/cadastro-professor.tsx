import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useAuth } from "@/hooks/useAuth";
import {
  GraduationCap,
  Sparkles,
  ChevronRight,
  BookOpen,
  Users,
  TrendingUp,
  Wallet,
  Target,
  CheckCircle2,
  Video,
  Award,
  Clock,
  ArrowRight,
} from "lucide-react";

export const Route = createFileRoute("/cadastro-professor")({
  head: () => ({
    meta: [
      { title: "Seja Professor — Norta Academy" },
      { name: "description", content: "Candidate-se para ser professor na Norta Academy. Compartilhe seu conhecimento e alcance milhares de alunos no ENEM." },
      { property: "og:title", content: "Seja Professor — Norta Academy" },
      { property: "og:description", content: "Candidate-se para ser professor na Norta Academy. Compartilhe seu conhecimento e alcance milhares de alunos no ENEM." },
    ],
  }),
  component: CadastroProfessorPage,
});

function CadastroProfessorPage() {
  const { user, loading } = useAuth();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const ctaPath = user ? "/aplicar-professor" : "/auth?redirect=/aplicar-professor";

  return (
    <div className="min-h-screen">
      <Navbar />
      <main id="main-content">
        <Hero ctaPath={ctaPath} loading={loading} />
        <Benefits />
        <HowItWorks />
        <Requirements />
        <Testimonials />
        <FinalCTA ctaPath={ctaPath} loading={loading} />
      </main>
      <Footer />
    </div>
  );
}

/* ---------------- HERO ---------------- */
function Hero({ ctaPath, loading }: { ctaPath: string; loading: boolean }) {
  return (
    <section className="relative overflow-hidden min-h-[600px] sm:min-h-[680px] md:min-h-[720px]">
      <div className="absolute inset-0 bg-gradient-glow pointer-events-none" aria-hidden="true" />
      <div className="absolute inset-0 bg-gradient-mesh opacity-60 pointer-events-none" aria-hidden="true" />
      <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-16 pb-12 md:pt-24 md:pb-20 text-center relative">
        <div className={`space-y-5 md:space-y-6 flex flex-col items-center ${loading ? "" : "hero-rise"}`}>
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-accent text-accent-foreground text-xs sm:text-sm font-medium">
            <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> Programa de Professores
          </div>
          <h1 className="text-3xl sm:text-5xl lg:text-[3.4rem] font-bold leading-[1.1]">
            Compartilhe seu conhecimento e <span className="text-gradient">transforme vidas</span>
          </h1>
          <p className="text-base sm:text-lg text-muted-foreground max-w-2xl">
            Junte-se à <strong className="text-foreground">Norta Academy</strong> e alcance milhares de alunos que precisam da sua experiência para conquistar a aprovação no ENEM.
          </p>
          <div className="w-full sm:w-auto flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="relative isolate w-full sm:w-auto">
              <span className="cta-ring" aria-hidden="true" />
              <Button
                size="lg"
                className="cta-pulse w-full sm:w-auto bg-gradient-cta shadow-glow hover:opacity-90 text-base sm:text-lg font-semibold h-14 sm:h-16 px-8 sm:px-10 ring-2 ring-primary/30 ring-offset-2 ring-offset-background"
                asChild
              >
                <Link to={ctaPath}>
                  <GraduationCap className="w-5 h-5 mr-2" />
                  Quero ser Professor
                  <ChevronRight className="w-5 h-5 ml-1" />
                </Link>
              </Button>
            </div>
            <Button
              size="lg"
              variant="outline"
              className="w-full sm:w-auto h-14 sm:h-16 px-6 text-base font-semibold border-[#c9a96e]/40 text-[#c9a96e] hover:bg-[#c9a96e]/10"
              asChild
            >
              <Link to="/auth">
                Já tenho conta · Entrar
              </Link>
            </Button>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 pt-1 text-xs sm:text-sm text-muted-foreground">
            <div className="flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4 text-success" /> Gratuito para candidatar</div>
            <div className="flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4 text-success" /> Análise em até 5 dias</div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------------- BENEFÍCIOS ---------------- */
function Benefits() {
  const items = [
    { icon: Wallet, t: "Remuneração competitiva", d: "Receba por aula, por aluno ou por pacote. Você define sua estratégia com suporte da plataforma." },
    { icon: Users, t: "Alcance nacional", d: "Conecte-se com milhares de alunos de todo o Brasil que buscam preparação para o ENEM." },
    { icon: TrendingUp, t: "Crescimento contínuo", d: "Acompanhe métricas de desempenho, evolução dos alunos e construa sua reputação na plataforma." },
    { icon: BookOpen, t: "Conteúdo estruturado", d: "Utilize nossa metodologia com planos de aula, simulados e trilhas de estudo já validadas." },
    { icon: Target, t: "Foco no que importa", d: "Dê aulas sobre o que domina. Você escolhe as matérias e o formato: ao vivo, gravado ou turmas." },
    { icon: Award, t: "Reconhecimento", d: "Professores destaque ganham selos de qualidade, destaque no marketplace e bônus exclusivos." },
  ];

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12 md:py-20">
      <div className="text-center max-w-2xl mx-auto mb-12">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-semibold mb-4">
          POR QUE SER PROFESSOR NA NA
        </div>
        <h2 className="text-2xl sm:text-4xl font-bold">Benefícios <span className="text-gradient">exclusivos</span> para educadores</h2>
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {items.map((it) => (
          <Card key={it.t} className="p-6 border border-border/40 hover:border-primary/30 transition-all hover:-translate-y-1 hover:shadow-card">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#c9a96e]/20 to-[#c9a96e]/5 flex items-center justify-center mb-4">
              <it.icon className="w-6 h-6 text-[#c9a96e]" />
            </div>
            <h3 className="font-bold text-lg mb-1.5">{it.t}</h3>
            <p className="text-sm text-muted-foreground">{it.d}</p>
          </Card>
        ))}
      </div>
    </section>
  );
}

/* ---------------- COMO FUNCIONA ---------------- */
function HowItWorks() {
  const steps = [
    { n: "01", icon: ClipboardListLucide, t: "Candidate-se", d: "Preencha o formulário com seus dados, formação, experiência e envie seu currículo ou vídeo de apresentação." },
    { n: "02", icon: Clock, t: "Análise da equipe", d: "Nossa equipe pedagógica avalia seu perfil em até 5 dias úteis. Verificamos formação e experiência." },
    { n: "03", icon: Video, t: "Comece a ensinar", d: "Aprovado? Você recebe acesso ao painel do professor e pode publicar aulas, turmas e lives." },
  ];

  return (
    <section className="bg-gradient-card py-12 md:py-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="text-center max-w-2xl mx-auto mb-14">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-semibold mb-4">
            ETAPAS
          </div>
          <h2 className="text-2xl sm:text-4xl font-bold">Como se tornar um professor <span className="text-gradient">NA</span></h2>
          <p className="text-muted-foreground mt-3">Três passos simples para começar a compartilhar seu conhecimento.</p>
        </div>
        <div className="grid md:grid-cols-3 gap-5 mb-12">
          {steps.map((s) => (
            <Card key={s.n} className="p-7 relative overflow-hidden hover:shadow-glow transition-all border border-border/40">
              <div className="font-display font-bold text-sm text-gradient mb-3">PASSO {s.n}</div>
              <div className="w-14 h-14 rounded-2xl bg-gradient-cta flex items-center justify-center mb-4 shadow-glow">
                <s.icon className="w-7 h-7 text-white" />
              </div>
              <h3 className="font-bold text-xl mb-2">{s.t}</h3>
              <p className="text-sm text-muted-foreground">{s.d}</p>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------------- REQUISITOS ---------------- */
function Requirements() {
  const reqs = [
    "Formação superior completa (licenciatura ou bacharelado)",
    "Experiência mínima de 1 ano dando aulas ou criando conteúdo educacional",
    "Domínio em pelo menos uma disciplina do ENEM (Matemática, Humanas, Natureza ou Linguagens)",
    "Disponibilidade para gravar aulas ou ministrar lives",
    "Compromisso com a qualidade e evolução dos alunos",
  ];

  return (
    <section className="max-w-4xl mx-auto px-4 sm:px-6 py-12 md:py-20">
      <div className="text-center max-w-2xl mx-auto mb-10">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-semibold mb-4">
          REQUISITOS
        </div>
        <h2 className="text-2xl sm:text-4xl font-bold">O que buscamos <span className="text-gradient">em um professor</span></h2>
      </div>
      <Card className="p-6 sm:p-8 border border-border/40">
        <ul className="space-y-4">
          {reqs.map((r, i) => (
            <li key={i} className="flex items-start gap-3">
              <div className="w-6 h-6 rounded-full bg-gradient-cta flex items-center justify-center shrink-0 mt-0.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-white" />
              </div>
              <span className="text-sm sm:text-base text-muted-foreground">{r}</span>
            </li>
          ))}
        </ul>
      </Card>
    </section>
  );
}

/* ---------------- DEPOIMENTOS ---------------- */
function Testimonials() {
  const items = [
    {
      name: "Prof. Ricardo M.",
      role: "Matemática ENEM",
      text: "Em 3 meses na plataforma, já tinha mais de 200 alunos nas minhas turmas. A estrutura da NA me permite focar no que faço de melhor: ensinar.",
    },
    {
      name: "Profa. Ana Caroline",
      role: "Ciências da Natureza",
      text: "O suporte pedagógico da equipe é incrível. Eles me ajudaram a estruturar minhas aulas e os resultados dos alunos falam por si.",
    },
    {
      name: "Prof. Diego S.",
      role: "Humanas",
      text: "A remuneração é justa e transparente. Além disso, o reconhecimento como professor destaque abriu portas para outros projetos.",
    },
  ];

  return (
    <section className="bg-gradient-card py-12 md:py-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-semibold mb-4">
            DEPOIMENTOS
          </div>
          <h2 className="text-2xl sm:text-4xl font-bold">O que dizem nossos <span className="text-gradient">professores</span></h2>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {items.map((it) => (
            <Card key={it.name} className="p-6 border border-border/40">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-full bg-gradient-cta flex items-center justify-center text-white font-bold text-sm">
                  {it.name.split(" ").map((n) => n[0]).join("").slice(0, 2)}
                </div>
                <div>
                  <div className="font-semibold text-sm">{it.name}</div>
                  <div className="text-xs text-muted-foreground">{it.role}</div>
                </div>
              </div>
              <p className="text-sm text-muted-foreground italic">"{it.text}"</p>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------------- CTA FINAL ---------------- */
function FinalCTA({ ctaPath, loading }: { ctaPath: string; loading: boolean }) {
  return (
    <section className="relative overflow-hidden py-16 md:py-24">
      <div className="absolute inset-0 bg-gradient-glow pointer-events-none" aria-hidden="true" />
      <div className="max-w-3xl mx-auto px-4 sm:px-6 text-center relative">
        <div className={`space-y-6 ${loading ? "" : "hero-rise"}`}>
          <h2 className="text-2xl sm:text-4xl font-bold">
            Pronto para <span className="text-gradient">fazer a diferença</span>?
          </h2>
          <p className="text-base sm:text-lg text-muted-foreground max-w-xl mx-auto">
            Candidate-se agora e comece sua jornada como professor da Norta Academy. A análise é rápida e você pode começar a ensinar em poucos dias.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <div className="relative isolate w-full sm:w-auto">
              <span className="cta-ring" aria-hidden="true" />
              <Button
                size="lg"
                className="cta-pulse w-full sm:w-auto bg-gradient-cta shadow-glow hover:opacity-90 text-base sm:text-lg font-semibold h-14 sm:h-16 px-8 sm:px-10"
                asChild
              >
                <Link to={ctaPath}>
                  <GraduationCap className="w-5 h-5 mr-2" />
                  Quero ser Professor
                  <ArrowRight className="w-5 h-5 ml-2" />
                </Link>
              </Button>
            </div>
            <Button
              size="lg"
              variant="outline"
              className="w-full sm:w-auto h-14 sm:h-16 px-6 text-base font-semibold border-[#c9a96e]/40 text-[#c9a96e] hover:bg-[#c9a96e]/10"
              asChild
            >
              <Link to="/auth">
                Já tenho conta · Entrar
              </Link>
            </Button>
          </div>
          <div className="text-xs text-muted-foreground pt-2">
            Dúvidas? Entre em contato com nossa equipe pelo e-mail <span className="text-foreground">professores@norta.academy</span>
          </div>
        </div>
      </div>
    </section>
  );
}

/* Lucide icon que não está no import principal — evita conflito de nome */
function ClipboardListLucide({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <rect width="8" height="4" x="8" y="2" rx="1" ry="1" />
      <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
      <path d="M12 11h4" />
      <path d="M12 16h4" />
      <path d="M8 11h.01" />
      <path d="M8 16h.01" />
    </svg>
  );
}
