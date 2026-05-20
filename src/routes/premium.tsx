import { createFileRoute, Link } from "@tanstack/react-router";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Lock, Check, X, Zap, Crown, AlertTriangle, Flame, Users,
  TrendingUp, Star, ShieldCheck, Clock, ArrowRight,
  Tv, ClipboardList, PenSquare, Sparkles, Brain, Trophy,
  Headphones, Download, Infinity as InfinityIcon,
} from "lucide-react";
import { DEFAULT_PLAN } from "@/lib/checkout-plans";
import { track } from "@/lib/analytics";
import { useEffect, useState } from "react";

const trackUpgrade = (source: string) => () =>
  track("upgrade_clicked", {
    context: "premium",
    source,
    from: "/premium",
    plan: DEFAULT_PLAN,
    cta: "desbloquear_agora",
  });

export const Route = createFileRoute("/premium")({
  head: () => ({
    meta: [
      { title: "Desbloquear Premium — Bom Estudo Enem" },
      { name: "description", content: "Seu plano gratuito chegou ao limite. Desbloqueie tudo agora." },
    ],
  }),
  component: Premium,
});

function useCountdown(seconds: number) {
  const [t, setT] = useState(seconds);
  useEffect(() => {
    const i = setInterval(() => setT((v) => (v > 0 ? v - 1 : 0)), 1000);
    return () => clearInterval(i);
  }, []);
  const m = String(Math.floor(t / 60)).padStart(2, "0");
  const s = String(t % 60).padStart(2, "0");
  return `${m}:${s}`;
}

function Premium() {
  const time = useCountdown(15 * 60);

  return (
    <div className="min-h-screen bg-gradient-to-b from-background via-muted/20 to-background">
      <Navbar />

      <section className="max-w-4xl mx-auto px-4 sm:px-6 py-10 md:py-16">
        {/* HERO BLOQUEIO */}
        <Card className="relative overflow-hidden p-8 md:p-12 text-center border-2 border-primary/30 shadow-glow bg-gradient-card">
          <div className="absolute inset-0 bg-gradient-glow opacity-30 pointer-events-none" />
          <div className="relative">
            <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-warning/15 border-2 border-warning/30 mb-5 animate-scale-in">
              <Lock className="w-10 h-10 text-warning" />
            </div>

            <Badge variant="outline" className="border-warning/40 text-warning mb-3">
              <AlertTriangle className="w-3 h-3 mr-1" /> CONTEÚDO BLOQUEADO
            </Badge>

            <h1 className="font-display font-bold text-3xl md:text-5xl mb-4">
              Seu plano gratuito <span className="text-gradient">chegou ao limite</span>
            </h1>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto mb-2">
              Você já aproveitou tudo que o Free oferece.
            </p>
            <p className="text-base md:text-lg text-foreground/80 max-w-2xl mx-auto mb-8">
              <strong>Sem acesso completo, sua evolução fica travada</strong> — e cada
              dia parado custa pontos no ENEM.
            </p>

            {/* Urgência */}
            <div className="inline-flex items-center gap-3 px-5 py-3 rounded-full bg-destructive/10 border border-destructive/30 mb-6">
              <Clock className="w-5 h-5 text-destructive animate-pulse" />
              <span className="text-sm font-semibold">
                Oferta especial expira em <span className="font-mono text-destructive text-base">{time}</span>
              </span>
            </div>

            <div>
              <Button size="lg" className="bg-gradient-cta shadow-glow text-lg px-8 h-14" asChild>
                <Link
                  to="/checkout"
                  search={{ plan: DEFAULT_PLAN, source: "premium_hero", from: "/premium" }}
                  onClick={trackUpgrade("premium_hero")}
                >
                  <Zap className="w-5 h-5 mr-2" /> Desbloquear agora
                </Link>
              </Button>
              <div className="text-xs text-muted-foreground mt-3 flex items-center justify-center gap-2">
                <ShieldCheck className="w-3 h-3" /> 7 dias de garantia · cancele quando quiser
              </div>
            </div>
          </div>
        </Card>

        {/* Prova social */}
        <div className="grid grid-cols-3 gap-3 md:gap-5 my-8">
          {[
            { icon: Users, value: "12.4k+", label: "alunos premium" },
            { icon: TrendingUp, value: "+187", label: "pts de média" },
            { icon: Star, value: "4.9/5", label: "avaliação" },
          ].map((s) => (
            <Card key={s.label} className="p-4 md:p-5 text-center">
              <s.icon className="w-5 h-5 text-primary mx-auto mb-2" />
              <div className="font-bold text-xl md:text-2xl">{s.value}</div>
              <div className="text-xs text-muted-foreground">{s.label}</div>
            </Card>
          ))}
        </div>

        {/* Antes vs Depois */}
        <div className="grid md:grid-cols-2 gap-5 mb-8">
          <Card className="p-6 border-destructive/20 bg-destructive/5">
            <div className="flex items-center gap-2 mb-4">
              <Lock className="w-5 h-5 text-destructive" />
              <h3 className="font-bold text-destructive">Continuando no Free</h3>
            </div>
            <ul className="space-y-2.5 text-sm">
              {[
                "Aulas bloqueadas nas matérias que mais caem",
                "Sem simulados ENEM completos",
                "Sem correção de redação",
                "Plano de estudo limitado",
                "Risco real de não atingir sua nota",
              ].map((t) => (
                <li key={t} className="flex items-start gap-2 text-muted-foreground">
                  <span className="text-destructive mt-0.5">✕</span> {t}
                </li>
              ))}
            </ul>
          </Card>

          <Card className="p-6 border-2 border-primary/40 bg-gradient-card shadow-glow">
            <div className="flex items-center gap-2 mb-4">
              <Crown className="w-5 h-5 text-primary" />
              <h3 className="font-bold text-primary">Com Premium liberado</h3>
            </div>
            <ul className="space-y-2.5 text-sm">
              {[
                "Liberação total de aulas e matérias",
                "Simulados ENEM ilimitados corrigidos",
                "Correção de redação por IA + professor",
                "Plano 100% personalizado e adaptativo",
                "Aceleração real da sua aprovação",
              ].map((t) => (
                <li key={t} className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-success shrink-0 mt-0.5" /> {t}
                </li>
              ))}
            </ul>
          </Card>
        </div>

        {/* BENEFÍCIOS PREMIUM — lista detalhada */}
        <div className="mb-10">
          <div className="text-center mb-6">
            <Badge variant="outline" className="border-primary/40 text-primary mb-3">
              <Crown className="w-3 h-3 mr-1" /> O QUE VOCÊ DESBLOQUEIA
            </Badge>
            <h2 className="font-display font-bold text-2xl md:text-3xl">
              Tudo o que vem no <span className="text-gradient">Premium</span>
            </h2>
            <p className="text-sm text-muted-foreground mt-2">
              Mais de 10 ferramentas pensadas para acelerar sua aprovação no ENEM.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            {[
              { icon: Tv, title: "Aulas completas e ilimitadas", desc: "Todas as matérias do ENEM, sem bloqueio." },
              { icon: ClipboardList, title: "Simulados ENEM ilimitados", desc: "Banca oficial, gabarito e desempenho." },
              { icon: PenSquare, title: "Correção de redação", desc: "IA + professor com nota nas 5 competências." },
              { icon: Sparkles, title: "Tutor IA ilimitado", desc: "Tira dúvidas 24h, explica passo a passo." },
              { icon: Brain, title: "Plano de estudos adaptativo", desc: "Ajusta sozinho ao seu desempenho real." },
              { icon: Trophy, title: "Ranking e conquistas", desc: "Gamificação completa para manter o ritmo." },
              { icon: Download, title: "Materiais para baixar", desc: "PDFs, resumos e mapas mentais offline." },
              { icon: Headphones, title: "Suporte prioritário", desc: "Atendimento humano em até 24h." },
            ].map((b) => (
              <Card key={b.title} className="p-4 flex items-start gap-3 hover:border-primary/40 transition-colors">
                <div className="w-10 h-10 rounded-lg bg-gradient-cta/15 flex items-center justify-center shrink-0">
                  <b.icon className="w-5 h-5 text-primary" />
                </div>
                <div className="min-w-0">
                  <div className="font-semibold text-sm">{b.title}</div>
                  <div className="text-xs text-muted-foreground mt-0.5">{b.desc}</div>
                </div>
              </Card>
            ))}
          </div>
        </div>

        {/* COMPARAÇÃO FREE vs PREMIUM */}
        <div className="mb-10">
          <div className="text-center mb-6">
            <Badge variant="outline" className="mb-3">COMPARATIVO</Badge>
            <h2 className="font-display font-bold text-2xl md:text-3xl">
              Free vs <span className="text-gradient">Premium</span>
            </h2>
          </div>

          <Card className="overflow-hidden p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/40">
                    <th className="text-left font-semibold py-3 px-4">Recurso</th>
                    <th className="text-center font-semibold py-3 px-4 w-28">Free</th>
                    <th className="text-center font-semibold py-3 px-4 w-28 text-primary">
                      <span className="inline-flex items-center gap-1">
                        <Crown className="w-4 h-4" /> Premium
                      </span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {([
                    { label: "Aulas disponíveis", free: "Limitadas (3 matérias)", premium: "Todas (ilimitadas)" },
                    { label: "Simulados ENEM completos", free: false, premium: true },
                    { label: "Correção de redação por IA", free: "1 por mês", premium: "Ilimitadas" },
                    { label: "Correção humana de redação", free: false, premium: true },
                    { label: "Tutor IA (perguntas)", free: "5 / dia", premium: "Ilimitado" },
                    { label: "Plano de estudos adaptativo", free: false, premium: true },
                    { label: "Diagnóstico personalizado", free: "Básico", premium: "Completo + replanejamento" },
                    { label: "Materiais para baixar (PDF)", free: false, premium: true },
                    { label: "Ranking, conquistas e XP", free: true, premium: true },
                    { label: "Suporte", free: "Comunidade", premium: "Prioritário 24h" },
                    { label: "Sem anúncios", free: false, premium: true },
                  ] as const).map((row) => (
                    <tr key={row.label} className="border-b border-border/40 last:border-0 hover:bg-muted/20">
                      <td className="py-3 px-4 text-foreground/90">{row.label}</td>
                      <td className="py-3 px-4 text-center">
                        {typeof row.free === "boolean" ? (
                          row.free
                            ? <Check className="w-4 h-4 text-success mx-auto" />
                            : <X className="w-4 h-4 text-muted-foreground/60 mx-auto" />
                        ) : (
                          <span className="text-xs text-muted-foreground">{row.free}</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-center bg-primary/5">
                        {typeof row.premium === "boolean" ? (
                          row.premium
                            ? <Check className="w-4 h-4 text-primary mx-auto" />
                            : <X className="w-4 h-4 text-muted-foreground/60 mx-auto" />
                        ) : (
                          <span className="text-xs font-medium text-primary">{row.premium}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-gradient-card">
                    <td className="py-4 px-4 font-semibold">
                      <span className="inline-flex items-center gap-1.5">
                        <InfinityIcon className="w-4 h-4 text-primary" /> Acesso total
                      </span>
                    </td>
                    <td className="py-4 px-4 text-center text-xs text-muted-foreground">R$ 0</td>
                    <td className="py-4 px-4 text-center bg-primary/10">
                      <Button size="sm" className="bg-gradient-cta shadow-glow" asChild>
                        <Link
                          to="/checkout"
                          search={{ plan: DEFAULT_PLAN, source: "premium_compare", from: "/premium" }}
                          onClick={trackUpgrade("premium_compare")}
                        >
                          Assinar
                        </Link>
                      </Button>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </Card>
        </div>


        {/* Escassez */}
        <Card className="p-5 mb-8 border-warning/30 bg-warning/5">
          <div className="flex items-center gap-3">
            <Flame className="w-6 h-6 text-warning shrink-0" />
            <div className="flex-1">
              <div className="font-semibold text-sm">Apenas 17 vagas com desconto hoje</div>
              <div className="text-xs text-muted-foreground">
                Mais de 240 alunos ativaram o Premium nas últimas 24h.
              </div>
            </div>
          </div>
          <div className="mt-3 h-2 rounded-full bg-muted overflow-hidden">
            <div className="h-full bg-gradient-to-r from-warning to-destructive" style={{ width: "83%" }} />
          </div>
        </Card>

        {/* Depoimento */}
        <Card className="p-6 mb-8">
          <div className="flex gap-1 mb-3">
            {[1, 2, 3, 4, 5].map((i) => <Star key={i} className="w-4 h-4 fill-warning text-warning" />)}
          </div>
          <p className="text-base md:text-lg italic mb-3">
            "Fiquei 2 meses no Free achando que dava conta. Quando virei Premium,
            saí de 580 para 742 pontos. Passei em Medicina."
          </p>
          <div className="text-sm text-muted-foreground">— Marina S., aprovada UFRJ 2025</div>
        </Card>

        {/* CTA FINAL */}
        <Card className="p-8 md:p-10 text-center bg-gradient-cta text-white shadow-glow relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-glow opacity-30" />
          <div className="relative">
            <Crown className="w-12 h-12 mx-auto mb-4" />
            <h2 className="font-display font-bold text-2xl md:text-3xl mb-3">
              Não deixe sua aprovação para amanhã
            </h2>
            <p className="opacity-90 mb-6 max-w-xl mx-auto">
              Desbloqueie tudo agora e comece a evoluir já no próximo estudo.
            </p>
            <Button size="lg" className="bg-white text-primary hover:bg-white/90 text-lg px-8 h-14" asChild>
              <Link
                to="/checkout"
                search={{ plan: DEFAULT_PLAN, source: "premium_footer", from: "/premium" }}
                onClick={trackUpgrade("premium_footer")}
              >
                Desbloquear agora <ArrowRight className="w-5 h-5 ml-2" />
              </Link>
            </Button>
            <div className="text-xs opacity-80 mt-4">
              Oferta válida por {time} · 7 dias de garantia
            </div>
          </div>
        </Card>
      </section>

      <Footer />
    </div>
  );
}
