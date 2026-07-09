import { createFileRoute, Link } from "@tanstack/react-router";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Trophy, Target, TrendingUp, ChevronRight, Sparkles, Brain, BookOpen, Calculator, Globe,
  Lock, AlertTriangle, Flame, Clock, Users, CheckCircle2, PenLine, CalendarCheck, Video, FileText, Zap,
} from "lucide-react";
import { useStudyPlan } from "@/hooks/useStudyPlan";
import type { AreaKey } from "@/lib/studyPlan";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/resultado")({
  head: () => ({
    meta: [
      { title: "Seu resultado — PROVAZ" },
      { name: "description", content: "Veja sua análise completa e desbloqueie o plano de estudos personalizado." },
    ],
  }),
  component: Resultado,
});

const AREA_ICON: Record<AreaKey, typeof Brain> = {
  matematica: Calculator,
  linguagens: BookOpen,
  humanas: Globe,
  natureza: Brain,
};

function useCountdown(minutes: number) {
  const [s, setS] = useState(minutes * 60);
  useEffect(() => {
    const t = setInterval(() => setS((x) => (x > 0 ? x - 1 : 0)), 1000);
    return () => clearInterval(t);
  }, []);
  const m = Math.floor(s / 60).toString().padStart(2, "0");
  const sec = (s % 60).toString().padStart(2, "0");
  return `${m}:${sec}`;
}

function Resultado() {
  const { plan, loaded, user } = useStudyPlan();
  const countdown = useCountdown(15);
  const [leadEmail, setLeadEmail] = useState<string | null>(null);
  const [leadName, setLeadName] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setLeadEmail(localStorage.getItem("provaz_diagnostic_email"));
      setLeadName(localStorage.getItem("provaz_diagnostic_name"));
    }
  }, []);

  if (!loaded) return <div className="min-h-screen" />;

  if (!plan) {
    return (
      <div className="min-h-screen">
        <Navbar />
        <section className="max-w-2xl mx-auto px-4 py-20 text-center">
          <Card className="p-10">
            <h1 className="text-2xl font-bold mb-3">Você ainda não fez o teste</h1>
            <p className="text-muted-foreground mb-6">Faça o diagnóstico de 5 minutos para gerar seu plano personalizado.</p>
            <Button size="lg" className="bg-gradient-cta shadow-glow" asChild>
              <Link to="/diagnostico">Começar teste <ChevronRight className="w-5 h-5 ml-1" /></Link>
            </Button>
          </Card>
        </section>
        <Footer />
      </div>
    );
  }

  const sorted = [...plan.scores].sort((a, b) => b.score - a.score);
  const fortes = sorted.slice(0, 2);
  const fracos = sorted.slice(-2).reverse();
  const piorArea = fracos[0];
  const gap = plan.targetScore - plan.currentScore;
  const lockedCount = plan.missions.filter((m) => m.premium).length;

  // Mensagem emocional adaptada ao nível
  const emotional =
    plan.level === "Avançado"
      ? "Você está perto, mas não no nível que aprova. Sem o ritmo certo, pode estagnar e ficar de fora dos cursos mais concorridos."
      : plan.level === "Intermediário"
      ? "Você tem base, mas se continuar estudando do jeito atual, dificilmente vai atingir a nota dos seus sonhos."
      : "Sua base ainda está fraca. Sem um plano claro, o ENEM vai te pegar de surpresa e o tempo vai passar rápido.";

  return (
    <div className="min-h-screen">
      <Navbar />
      <section className="max-w-5xl mx-auto px-4 sm:px-6 py-10 md:py-16">
        {/* 1. RESULTADO */}
        <div className="text-center mb-10 animate-[fade-up_0.6s_ease-out]">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-success/15 text-success text-sm font-medium mb-4">
            <Sparkles className="w-4 h-4" /> Análise concluída com IA
          </div>
          <h1 className="text-4xl md:text-5xl font-bold mb-3">
            Seu nível: <span className="text-gradient">{plan.level}</span>
          </h1>
          <p className="text-muted-foreground max-w-xl mx-auto">
            Sua nota projetada no ENEM hoje seria <strong>{plan.currentScore}</strong>.
            {" "}Faltam <strong className="text-primary">{gap} pontos</strong> para sua meta.
          </p>
        </div>

        {/* Score cards */}
        <div className="grid md:grid-cols-3 gap-4 mb-10">
          <Card className="p-6 bg-gradient-cta text-white shadow-glow">
            <Trophy className="w-8 h-8 mb-2" />
            <div className="text-sm opacity-90">Nota atual</div>
            <div className="text-4xl font-display font-bold">{plan.currentScore}</div>
          </Card>
          <Card className="p-6">
            <Target className="w-8 h-8 mb-2 text-primary" />
            <div className="text-sm text-muted-foreground">Meta possível</div>
            <div className="text-4xl font-display font-bold text-gradient">{plan.targetScore}</div>
          </Card>
          <Card className="p-6">
            <TrendingUp className="w-8 h-8 mb-2 text-success" />
            <div className="text-sm text-muted-foreground">Potencial de ganho</div>
            <div className="text-4xl font-display font-bold text-success">+{gap}</div>
          </Card>
        </div>

        {/* 2. ANÁLISE — onde está errando */}
        <Card className="p-6 md:p-8 mb-6">
          <div className="flex items-center gap-2 mb-4">
            <Brain className="w-5 h-5 text-primary" />
            <h2 className="font-bold text-xl">Onde você está errando</h2>
          </div>
          <p className="text-muted-foreground mb-6">
            Analisamos cada resposta e identificamos os <strong>gargalos exatos</strong> que estão te impedindo de subir de nível:
          </p>
          <div className="space-y-5">
            {plan.scores.map((a) => {
              const Icon = AREA_ICON[a.key];
              const status = a.score < 50 ? "crítico" : a.score < 70 ? "atenção" : "ok";
              const statusColor = status === "crítico" ? "text-destructive" : status === "atenção" ? "text-warning-foreground" : "text-success";
              return (
                <div key={a.key}>
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: a.color.replace(")", " / 0.12)") }}>
                        <Icon className="w-5 h-5" style={{ color: a.color }} />
                      </div>
                      <div>
                        <div className="font-semibold flex items-center gap-2">
                          {a.name}
                          <span className={`text-xs font-bold uppercase ${statusColor}`}>{status}</span>
                        </div>
                        <div className="text-xs text-muted-foreground">{a.topic}</div>
                      </div>
                    </div>
                    <div className="font-bold text-lg">{a.score}%</div>
                  </div>
                  <div className="h-2.5 rounded-full bg-muted overflow-hidden">
                    <div className="h-full rounded-full transition-all duration-1000" style={{ width: `${a.score}%`, background: a.color }} />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="grid md:grid-cols-2 gap-4 mt-6">
            <div className="p-4 rounded-xl border border-success/30 bg-success/5">
              <div className="flex items-center gap-2 mb-2"><TrendingUp className="w-4 h-4 text-success" /><strong className="text-sm">Pontos fortes 💪</strong></div>
              <ul className="text-sm space-y-1">
                {fortes.map((a) => <li key={a.key} className="flex justify-between"><span>{a.name}</span><span className="font-bold text-success">{a.score}%</span></li>)}
              </ul>
            </div>
            <div className="p-4 rounded-xl border border-destructive/30 bg-destructive/5">
              <div className="flex items-center gap-2 mb-2"><Target className="w-4 h-4 text-destructive" /><strong className="text-sm">Pontos críticos 🎯</strong></div>
              <ul className="text-sm space-y-1">
                {fracos.map((a) => <li key={a.key} className="flex justify-between"><span>{a.name}</span><span className="font-bold text-destructive">{a.score}%</span></li>)}
              </ul>
            </div>
          </div>
        </Card>

        {/* 3. DIAGNÓSTICO EMOCIONAL */}
        <Card className="p-6 md:p-8 mb-6 border-2 border-destructive/30 bg-destructive/5">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-destructive/15 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-6 h-6 text-destructive" />
            </div>
            <div>
              <h3 className="font-bold text-lg mb-2">⚠️ Atenção: continuar assim é arriscado</h3>
              <p className="text-sm text-foreground/80 mb-3">{emotional}</p>
              <p className="text-sm text-muted-foreground">
                Sua maior dificuldade hoje é <strong className="text-foreground">{piorArea.name}</strong> ({piorArea.score}%).
                Sem corrigir esse ponto, você perde em média <strong className="text-destructive">120 a 180 pontos</strong> no ENEM —
                o suficiente para ficar de fora do curso que você quer.
              </p>
            </div>
          </div>
        </Card>

        {/* 4. SOLUÇÃO — plano personalizado */}
        <Card className="p-6 md:p-8 mb-6 bg-gradient-card border-2 border-primary/20">
          <div className="flex items-center gap-2 mb-3">
            <Sparkles className="w-5 h-5 text-primary" />
            <h2 className="font-bold text-xl">Mas tem uma boa notícia 🎉</h2>
          </div>
          <p className="text-muted-foreground mb-5">
            Já criamos um <strong className="text-foreground">plano de estudo 100% personalizado</strong> com base nas suas respostas.
            Ele foca exatamente nos pontos onde você mais perde tempo — e onde mais pode ganhar pontos rápido.
          </p>

          <div className="space-y-2 mb-6">
            {plan.missions.slice(0, 6).map((m) => (
              <div key={m.id} className={`flex items-center justify-between p-3 rounded-xl border ${m.premium ? "border-warning/40 bg-warning/5" : "border-border"}`}>
                <div className="flex items-center gap-3 min-w-0">
                  {m.premium ? <Lock className="w-5 h-5 text-warning-foreground shrink-0" /> : <Sparkles className="w-5 h-5 text-primary shrink-0" />}
                  <div className="min-w-0">
                    <div className={`font-medium text-sm truncate ${m.premium ? "blur-[3px] select-none" : ""}`}>{m.title}</div>
                    <div className="text-xs text-muted-foreground">{m.duration} min · +{m.xp} XP</div>
                  </div>
                </div>
                {m.premium && <span className="text-xs px-2 py-1 rounded-full bg-warning/15 text-warning-foreground font-bold shrink-0 ml-2">🔒 PREMIUM</span>}
              </div>
            ))}
          </div>

          <div className="text-center text-sm text-muted-foreground">
            <Lock className="w-4 h-4 inline mr-1" />
            <strong className="text-foreground">{lockedCount} aulas e simulados</strong> do seu plano estão bloqueadas
          </div>
        </Card>

        {/* 5 + 6. OFERTA + BENEFÍCIOS */}
        <Card className="p-6 md:p-10 mb-6 bg-gradient-cta text-white shadow-glow relative overflow-hidden">
          <div className="absolute top-4 right-4 inline-flex items-center gap-1 bg-white/20 backdrop-blur px-3 py-1 rounded-full text-xs font-bold">
            <Flame className="w-3 h-3" /> OFERTA LIMITADA
          </div>

          <div className="max-w-2xl">
            <h2 className="font-display font-bold text-3xl md:text-4xl mb-3">
              Desbloqueie seu plano completo agora 🚀
            </h2>
            <p className="text-white/90 mb-6">
              Acelere de <strong>{plan.currentScore}</strong> para <strong>{plan.targetScore}+</strong> com o método que já aprovou +12.000 alunos.
            </p>

            <div className="grid sm:grid-cols-2 gap-3 mb-6">
              {[
                { icon: Video, t: "Aulas completas", d: "Videoaulas direto ao ponto" },
                { icon: CalendarCheck, t: "Cronograma automático", d: "Saiba o que estudar todo dia" },
                { icon: FileText, t: "Simulados ENEM", d: "Provas reais + correção" },
                { icon: PenLine, t: "Correção de redação", d: "Feedback detalhado em 24h" },
              ].map(({ icon: I, t, d }) => (
                <div key={t} className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                    <I className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="font-bold text-sm">{t}</div>
                    <div className="text-xs text-white/80">{d}</div>
                  </div>
                </div>
              ))}
            </div>

            {/* Gatilhos: urgência + escassez */}
            <div className="flex flex-wrap gap-3 mb-6 text-sm">
              <div className="inline-flex items-center gap-1.5 bg-white/15 backdrop-blur px-3 py-1.5 rounded-full">
                <Clock className="w-4 h-4" /> Oferta expira em <strong className="font-mono">{countdown}</strong>
              </div>
              <div className="inline-flex items-center gap-1.5 bg-white/15 backdrop-blur px-3 py-1.5 rounded-full">
                <Users className="w-4 h-4" /> Restam <strong>17 vagas</strong> nesta turma
              </div>
            </div>

            {/* CTA */}
            <div className="flex flex-col sm:flex-row gap-3 sm:items-center">
              <Button size="lg" className="h-14 px-8 bg-white text-primary hover:bg-white/90 font-bold text-base w-full sm:w-auto shadow-xl" asChild>
                <Link
                  to="/auth"
                  search={
                    user
                      ? undefined
                      : { redirect: "/onboarding", email: leadEmail || undefined, name: leadName || undefined }
                  }
                >
                  <Sparkles className="w-5 h-5 mr-2" />
                  {user ? "Configurar meu plano" : "Criar conta grátis e salvar plano"}
                  <ChevronRight className="w-5 h-5 ml-1" />
                </Link>
              </Button>
              <Button size="lg" variant="outline" className="h-14 px-6 bg-white/10 border-white/40 text-white hover:bg-white/20 hover:text-white w-full sm:w-auto" asChild>
                <Link to="/pricing">
                  <Zap className="w-5 h-5 mr-2" />
                  Ver plano completo
                </Link>
              </Button>
            </div>
            <p className="text-xs text-white/80 mt-3">
              {user
                ? "✓ Personalizamos sua rotina · ✓ 7 dias de garantia no premium"
                : "✓ Grátis · ✓ Seu plano fica salvo · ✓ Acompanhe seu progresso"}
            </p>
          </div>
        </Card>

        {/* 7. TRANSFORMAÇÃO (antes / depois) */}
        <Card className="p-6 md:p-8 mb-6">
          <h3 className="font-bold text-xl mb-5 text-center">Sua transformação em 4 meses ✨</h3>
          <div className="grid md:grid-cols-2 gap-4">
            <div className="p-5 rounded-2xl border-2 border-destructive/30 bg-destructive/5">
              <div className="text-xs font-bold text-destructive mb-2">HOJE — SEM PLANO</div>
              <ul className="space-y-2 text-sm">
                <li className="flex gap-2"><span>❌</span> Estuda sem saber o que cai</li>
                <li className="flex gap-2"><span>❌</span> Nota travada em <strong>{plan.currentScore}</strong></li>
                <li className="flex gap-2"><span>❌</span> Ansiedade aumentando a cada simulado</li>
                <li className="flex gap-2"><span>❌</span> Risco real de não passar</li>
              </ul>
            </div>
            <div className="p-5 rounded-2xl border-2 border-success/40 bg-success/5">
              <div className="text-xs font-bold text-success mb-2">DEPOIS — COM O PLANO COMPLETO</div>
              <ul className="space-y-2 text-sm">
                <li className="flex gap-2"><CheckCircle2 className="w-4 h-4 text-success shrink-0 mt-0.5" /> Estudo focado no que cai mesmo</li>
                <li className="flex gap-2"><CheckCircle2 className="w-4 h-4 text-success shrink-0 mt-0.5" /> Nota subindo até <strong>{plan.targetScore}+</strong></li>
                <li className="flex gap-2"><CheckCircle2 className="w-4 h-4 text-success shrink-0 mt-0.5" /> Confiança e motivação todo dia</li>
                <li className="flex gap-2"><CheckCircle2 className="w-4 h-4 text-success shrink-0 mt-0.5" /> Aprovação na universidade que você quer</li>
              </ul>
            </div>
          </div>
        </Card>

        {/* CTA FINAL */}
        <Card className="p-8 text-center bg-gradient-card border-2 border-primary/30">
          <h3 className="font-display font-bold text-2xl md:text-3xl mb-2">
            Sua aprovação começa <span className="text-gradient">hoje</span> 🎯
          </h3>
          <p className="text-muted-foreground mb-6 max-w-md mx-auto">
            Cada dia sem o plano certo é um ponto a menos no ENEM. Não deixe passar.
          </p>
          <Button size="lg" className="bg-gradient-cta shadow-glow h-14 px-8 font-bold text-base" asChild>
            <Link to="/pricing">
              <Zap className="w-5 h-5 mr-2 fill-current" />
              Quero meu plano completo
            </Link>
          </Button>
          {!user && (
            <div className="mt-5 text-xs text-muted-foreground">
              Já tem conta? <Link to="/auth" className="text-primary underline">Entrar</Link>
            </div>
          )}
        </Card>
      </section>
      <Footer />
    </div>
  );
}
