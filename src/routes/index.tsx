import { createFileRoute, Link } from "@tanstack/react-router";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Brain, Trophy, Target, Zap, Flame, Star, ChevronRight, CheckCircle2, Sparkles, Users, BookOpen, Award } from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Bom Estudo Enem — Plano de estudos personalizado e gamificado" },
      { name: "description", content: "Faça o diagnóstico grátis e receba um plano de estudos personalizado para sua aprovação no ENEM. Gamificado, simples e eficaz." },
    ],
  }),
  component: Landing,
});

function Landing() {
  return (
    <div className="min-h-screen">
      <Navbar />
      <Hero />
      <Stats />
      <Features />
      <HowItWorks />
      <Testimonials />
      <FinalCTA />
      <Footer />
    </div>
  );
}

function Hero() {
  return (
    <section className="relative overflow-hidden">
      <div className="absolute inset-0 bg-gradient-glow pointer-events-none" />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-16 pb-24 md:pt-24 md:pb-32 grid lg:grid-cols-2 gap-12 items-center relative">
        <div className="space-y-6 animate-[fade-up_0.6s_ease-out]">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-accent text-accent-foreground text-sm font-medium">
            <Sparkles className="w-4 h-4" /> +50 mil estudantes preparando-se agora
          </div>
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold leading-[1.05]">
            Sua aprovação no <span className="text-gradient">ENEM</span> começa com o plano certo.
          </h1>
          <p className="text-lg text-muted-foreground max-w-xl">
            Faça um diagnóstico de 5 minutos e receba um <strong>plano de estudos personalizado</strong>, gamificado e adaptado ao seu nível. Estude menos. Acerte mais.
          </p>
          <div className="flex flex-col sm:flex-row gap-3">
            <Button size="lg" className="bg-gradient-cta shadow-glow hover:opacity-90 text-base h-14 px-8 animate-[pulse-glow_2.5s_ease-in-out_infinite]" asChild>
              <Link to="/diagnostico">Começar diagnóstico grátis <ChevronRight className="w-5 h-5 ml-1" /></Link>
            </Button>
            <Button size="lg" variant="outline" className="h-14 px-8" asChild>
              <Link to="/pricing">Ver planos</Link>
            </Button>
          </div>
          <div className="flex items-center gap-4 pt-2 text-sm text-muted-foreground">
            <div className="flex -space-x-2">
              {[290, 250, 320, 200].map((h, i) => (
                <div key={i} className="w-8 h-8 rounded-full border-2 border-background" style={{ background: `oklch(0.65 0.18 ${h})` }} />
              ))}
            </div>
            <div className="flex items-center gap-1">
              {[1,2,3,4,5].map(i => <Star key={i} className="w-4 h-4 fill-warning text-warning" />)}
              <span className="ml-1 font-medium text-foreground">4.9</span> · 12k avaliações
            </div>
          </div>
        </div>
        <div className="relative">
          <HeroCard />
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
            <div className="text-xs text-muted-foreground">Seu nível</div>
            <div className="font-display font-bold text-2xl">Nível 12 · Estudante Pro</div>
          </div>
          <div className="w-14 h-14 rounded-2xl bg-gradient-cta flex items-center justify-center shadow-glow">
            <Trophy className="w-7 h-7 text-white" />
          </div>
        </div>
        <div className="space-y-3">
          <ProgressBar label="Matemática" value={72} color="oklch(0.52 0.24 290)" />
          <ProgressBar label="Linguagens" value={85} color="oklch(0.58 0.20 250)" />
          <ProgressBar label="Ciências Humanas" value={48} color="oklch(0.68 0.20 285)" />
          <ProgressBar label="Ciências da Natureza" value={61} color="oklch(0.60 0.22 270)" />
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

function Stats() {
  return (
    <section className="border-y border-border/50 bg-muted/30">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
        {[
          { v: "+50k", l: "Estudantes ativos" },
          { v: "94%", l: "Aprovação acima da média" },
          { v: "+2M", l: "Questões resolvidas" },
          { v: "4.9★", l: "Avaliação na app store" },
        ].map((s) => (
          <div key={s.l}>
            <div className="text-3xl md:text-4xl font-display font-bold text-gradient">{s.v}</div>
            <div className="text-sm text-muted-foreground mt-1">{s.l}</div>
          </div>
        ))}
      </div>
    </section>
  );
}

function Features() {
  const items = [
    { icon: Brain, t: "Diagnóstico inteligente", d: "Em 5 minutos descobrimos exatamente o que você precisa estudar." },
    { icon: Target, t: "Plano personalizado", d: "Trilha única adaptada ao seu nível, ritmo e meta de pontuação." },
    { icon: Trophy, t: "Gamificação real", d: "Ganhe XP, suba de nível, mantenha streaks e dispute o ranking." },
    { icon: BookOpen, t: "Banco de questões", d: "+30 mil questões oficiais do ENEM com correção comentada." },
    { icon: Zap, t: "Revisão espaçada", d: "Algoritmo que revisa o que você esquece, na hora certa." },
    { icon: Users, t: "Comunidade ativa", d: "Estude junto, tire dúvidas e participe de grupos por matéria." },
  ];
  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 py-20">
      <div className="text-center max-w-2xl mx-auto mb-14">
        <h2 className="text-3xl sm:text-4xl font-bold">Tudo que você precisa em <span className="text-gradient">um só lugar</span></h2>
        <p className="text-muted-foreground mt-3">Pensado para a geração que cresceu jogando — porque estudar pode (e deve) ser viciante.</p>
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
    </section>
  );
}

function HowItWorks() {
  const steps = [
    { n: "01", t: "Faça o diagnóstico", d: "Responda perguntas rápidas para mapear seu nível em cada área." },
    { n: "02", t: "Receba seu plano", d: "Trilha personalizada com aulas, exercícios e simulados na medida certa." },
    { n: "03", t: "Estude jogando", d: "Complete missões diárias, suba de nível e mantenha sua sequência viva." },
    { n: "04", t: "Conquiste sua vaga", d: "Acompanhe sua evolução e veja sua nota projetada subir semana após semana." },
  ];
  return (
    <section className="bg-gradient-card py-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="text-center max-w-2xl mx-auto mb-14">
          <h2 className="text-3xl sm:text-4xl font-bold">Do diagnóstico à <span className="text-gradient">aprovação</span></h2>
          <p className="text-muted-foreground mt-3">4 passos simples para destravar sua melhor versão de estudante.</p>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {steps.map((s) => (
            <Card key={s.n} className="p-6 relative overflow-hidden">
              <div className="text-5xl font-display font-bold text-gradient/20 absolute top-2 right-3 opacity-30">{s.n}</div>
              <div className="font-display font-bold text-2xl text-gradient mb-2">{s.n}</div>
              <h3 className="font-bold text-lg mb-1.5">{s.t}</h3>
              <p className="text-sm text-muted-foreground">{s.d}</p>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}

function Testimonials() {
  const t = [
    { n: "Marina, 18", c: "Em 3 meses subi 180 pontos. O plano personalizado faz toda diferença.", a: "Aprovada em Medicina UFMG" },
    { n: "João, 19", c: "Nunca consegui ter constância antes. As missões diárias me viciaram (no bom sentido).", a: "Aprovado em Engenharia USP" },
    { n: "Carla, 17", c: "Adoro o ranking, parece game. E o melhor: minha nota só sobe.", a: "1ª colocada do colégio" },
  ];
  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 py-20">
      <div className="text-center max-w-2xl mx-auto mb-14">
        <h2 className="text-3xl sm:text-4xl font-bold">Histórias que <span className="text-gradient">inspiram</span></h2>
      </div>
      <div className="grid md:grid-cols-3 gap-5">
        {t.map((x) => (
          <Card key={x.n} className="p-6">
            <div className="flex gap-1 mb-3">{[1,2,3,4,5].map(i => <Star key={i} className="w-4 h-4 fill-warning text-warning" />)}</div>
            <p className="text-foreground/90 mb-4">"{x.c}"</p>
            <div className="font-semibold">{x.n}</div>
            <div className="text-sm text-muted-foreground">{x.a}</div>
          </Card>
        ))}
      </div>
    </section>
  );
}

function FinalCTA() {
  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-20">
      <div className="bg-gradient-cta rounded-3xl p-10 md:p-16 text-center text-white shadow-glow relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-glow opacity-50" />
        <div className="relative">
          <h2 className="text-3xl md:text-5xl font-bold mb-4">Sua aprovação está a 5 minutos daqui.</h2>
          <p className="text-white/90 max-w-xl mx-auto mb-8">Faça o diagnóstico agora — é grátis, rápido e o seu plano fica pronto na hora.</p>
          <Button size="lg" className="bg-white text-primary hover:bg-white/90 h-14 px-8 text-base font-semibold" asChild>
            <Link to="/diagnostico">Quero meu plano grátis <ChevronRight className="w-5 h-5 ml-1" /></Link>
          </Button>
        </div>
      </div>
    </section>
  );
}
