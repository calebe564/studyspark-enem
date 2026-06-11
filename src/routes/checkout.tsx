import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  ShieldCheck, Lock, Check, Star, Users, Clock, Flame,
  Crown, Sparkles, AlertCircle, Award, TrendingUp,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { StripeEmbeddedCheckout } from "@/components/StripeEmbeddedCheckout";
import { PaymentTestModeBanner } from "@/components/PaymentTestModeBanner";
import {
  DEFAULT_PLAN,
  isCheckoutPlanKey,
  resolvePriceId,
  type CheckoutPlanKey,
} from "@/lib/checkout-plans";
import { trackFunnelStep, resolveContext } from "@/lib/analytics";

type CheckoutSearch = {
  plan: CheckoutPlanKey;
  source?: string;
  from?: string;
};

export const Route = createFileRoute("/checkout")({
  component: CheckoutPage,
  validateSearch: (search: Record<string, unknown>): CheckoutSearch => ({
    plan: isCheckoutPlanKey(search.plan) ? search.plan : DEFAULT_PLAN,
    source: typeof search.source === "string" ? search.source.slice(0, 64) : undefined,
    from: typeof search.from === "string" ? search.from.slice(0, 128) : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Checkout Seguro | Norta Academy Premium" },
      { name: "description", content: "Garanta sua vaga premium com pagamento 100% seguro." },
    ],
  }),
});

const PRICE_FULL = 597;
const PRICE_NOW = 297;

function CheckoutPage() {
  const { plan, source, from } = Route.useSearch();
  const priceId = resolvePriceId(plan);
  const [stockLeft] = useState(() => Math.floor(Math.random() * 8) + 12);
  const [viewers] = useState(() => Math.floor(Math.random() * 40) + 80);
  const [showCheckout, setShowCheckout] = useState(false);
  const [user, setUser] = useState<{ id: string; email: string | null } | null>(null);
  const [loadingUser, setLoadingUser] = useState(true);

  // Countdown timer
  const [secondsLeft, setSecondsLeft] = useState(15 * 60);
  useEffect(() => {
    const t = setInterval(() => setSecondsLeft(s => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, []);
  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const ss = String(secondsLeft % 60).padStart(2, "0");

  useEffect(() => {
    let mounted = true;
    supabase.auth.getUser().then(({ data }) => {
      if (!mounted) return;
      const u = data.user;
      setUser(u ? { id: u.id, email: u.email ?? null } : null);
      setLoadingUser(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      const u = session?.user;
      setUser(u ? { id: u.id, email: u.email ?? null } : null);
    });
    return () => { mounted = false; sub.subscription.unsubscribe(); };
  }, []);

  // Funil: checkout iniciado — contexto vem do `source` (aulas, redacao, simulados, premium…)
  useEffect(() => {
    trackFunnelStep("checkout_started", {
      context: resolveContext(source),
      source: source ?? "checkout",
      from,
      plan,
    });
  }, [source, from, plan]);

  const fmt = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-primary/5">
      <PaymentTestModeBanner />

      {/* Top trust bar */}
      <div className="bg-emerald-500/10 border-b border-emerald-500/20 text-center py-2 text-xs font-medium flex items-center justify-center gap-2">
        <Lock className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
        <span>Conexão segura · Pagamento processado por Stripe · PCI-DSS</span>
      </div>

      {/* Urgency timer */}
      <div className="bg-gradient-to-r from-red-500 via-orange-500 to-amber-500 text-white">
        <div className="max-w-5xl mx-auto px-4 py-2.5 flex items-center justify-center gap-3 text-sm font-semibold">
          <Flame className="w-4 h-4 animate-pulse" />
          <span className="hidden sm:inline">Oferta especial expira em</span>
          <span className="sm:hidden">Expira em</span>
          <span className="font-mono bg-white/20 px-2 py-0.5 rounded tabular-nums">{mm}:{ss}</span>
          <span className="hidden md:inline">· Apenas {stockLeft} vagas restantes hoje</span>
        </div>
      </div>

      <header className="max-w-5xl mx-auto px-4 sm:px-6 py-6 flex items-center justify-between">
        <Link to="/" className="font-display font-bold flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-gradient-cta flex items-center justify-center text-white text-xs font-bold">BE</div>
          Norta Academy
        </Link>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Lock className="w-3.5 h-3.5" /> Checkout seguro
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 pb-16">
        <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground mb-6">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75 animate-ping" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
          </span>
          <span><strong className="text-foreground">{viewers}</strong> pessoas vendo este checkout agora</span>
        </div>

        <div className="grid lg:grid-cols-[1fr_400px] gap-6">
          {/* LEFT — checkout */}
          <div className="space-y-6 order-2 lg:order-1">
            <Card className="p-6 border-border/60">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-7 h-7 rounded-full bg-primary text-primary-foreground font-bold text-sm flex items-center justify-center">1</div>
                <h2 className="font-display font-bold">Pagamento seguro</h2>
              </div>

              {!showCheckout && (
                <>
                  <p className="text-sm text-muted-foreground mb-4">
                    Clique abaixo para abrir o formulário de pagamento seguro. Os dados do seu cartão são processados diretamente pelo Stripe — nunca passam pelos nossos servidores.
                  </p>
                  {!user && !loadingUser && (
                    <div className="mb-4 p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-sm flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 text-amber-600 mt-0.5 flex-shrink-0" />
                      <span>
                        Você precisa estar logado para assinar.{" "}
                        <Link to="/auth" className="underline font-medium">Entrar agora</Link>.
                      </span>
                    </div>
                  )}
                  <Button
                    type="button"
                    size="lg"
                    disabled={!user || loadingUser}
                    onClick={() => setShowCheckout(true)}
                    className="w-full h-14 text-base bg-gradient-to-r from-emerald-500 to-teal-500 hover:opacity-90 shadow-glow font-bold"
                  >
                    <Lock className="w-4 h-4 mr-2" />
                    {loadingUser ? "Carregando..." : "Continuar para pagamento"}
                  </Button>
                </>
              )}

              {showCheckout && user && (
                <div className="rounded-lg overflow-hidden bg-white">
                  <StripeEmbeddedCheckout
                    priceId={priceId}
                    returnUrl={`${window.location.origin}/checkout/return?session_id={CHECKOUT_SESSION_ID}${source ? `&source=${encodeURIComponent(source)}` : ""}${from ? `&from=${encodeURIComponent(from)}` : ""}&plan=${encodeURIComponent(plan)}`}
                  />
                </div>
              )}
            </Card>

            {/* Trust badges */}
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="p-3 rounded-lg bg-muted/30 border border-border/40">
                <ShieldCheck className="w-6 h-6 mx-auto text-emerald-500 mb-1" />
                <div className="text-[10px] font-semibold">Compra protegida</div>
              </div>
              <div className="p-3 rounded-lg bg-muted/30 border border-border/40">
                <Lock className="w-6 h-6 mx-auto text-blue-500 mb-1" />
                <div className="text-[10px] font-semibold">SSL 256 bits</div>
              </div>
              <div className="p-3 rounded-lg bg-muted/30 border border-border/40">
                <Award className="w-6 h-6 mx-auto text-amber-500 mb-1" />
                <div className="text-[10px] font-semibold">Garantia 7 dias</div>
              </div>
            </div>

            <p className="text-[11px] text-center text-muted-foreground">
              Ao continuar, você concorda com os <Link to="/" className="underline">Termos</Link> e <Link to="/" className="underline">Política de Privacidade</Link>.
              Pagamento processado por Stripe (PCI-DSS Level 1).
            </p>
          </div>

          {/* RIGHT — summary */}
          <aside className="space-y-4 order-1 lg:order-2 lg:sticky lg:top-6 lg:self-start">
            <Card className="overflow-hidden border-border/60 shadow-xl">
              <div className="bg-gradient-to-br from-primary via-fuchsia-500 to-amber-500 p-5 text-white relative">
                <div className="absolute top-3 right-3">
                  <Badge className="bg-white/20 text-white border-white/30 backdrop-blur">
                    <Crown className="w-3 h-3 mr-1" /> PREMIUM
                  </Badge>
                </div>
                <div className="text-xs uppercase tracking-wider opacity-90">Plano anual</div>
                <h3 className="font-display font-bold text-2xl mt-1">Norta Academy Elite</h3>
                <p className="text-sm opacity-90 mt-1">Acesso completo até a aprovação</p>
              </div>

              <div className="p-5 space-y-4">
                <ul className="space-y-2 text-sm">
                  {[
                    "Aulas + simulados ilimitados",
                    "Correção de redação por IA",
                    "IA tutora 24h",
                    "Plano de estudos personalizado",
                    "Suporte prioritário",
                  ].map(f => (
                    <li key={f} className="flex gap-2"><Check className="w-4 h-4 text-emerald-500 flex-shrink-0 mt-0.5" /> {f}</li>
                  ))}
                </ul>

                <div className="border-t border-border/60 pt-4 space-y-2 text-sm">
                  <div className="flex justify-between text-muted-foreground">
                    <span>Plano Elite (12 meses)</span>
                    <span className="line-through">{fmt(PRICE_FULL)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Subtotal</span>
                    <span className="font-semibold">{fmt(PRICE_NOW)}</span>
                  </div>
                </div>

                <div className="border-t border-border/60 pt-4">
                  <div className="flex items-baseline justify-between">
                    <span className="text-sm font-semibold">Total</span>
                    <div className="text-right">
                      <div className="font-display font-bold text-3xl text-gradient">{fmt(PRICE_NOW)}</div>
                    </div>
                  </div>
                  <div className="mt-2 flex items-center gap-2 text-xs text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 rounded-lg px-3 py-2">
                    <TrendingUp className="w-3.5 h-3.5" />
                    Você economiza <strong>{fmt(PRICE_FULL - PRICE_NOW)}</strong> ({Math.round((1 - PRICE_NOW / PRICE_FULL) * 100)}% OFF)
                  </div>
                </div>
              </div>
            </Card>

            <Card className="p-4 border-orange-500/30 bg-orange-500/5">
              <div className="flex items-center gap-2 text-sm">
                <AlertCircle className="w-4 h-4 text-orange-500 flex-shrink-0" />
                <span><strong>Apenas {stockLeft} vagas</strong> restantes nesta condição</span>
              </div>
              <div className="mt-2 h-1.5 rounded-full bg-orange-500/20 overflow-hidden">
                <div className="h-full bg-gradient-to-r from-orange-500 to-red-500" style={{ width: `${Math.max(15, (stockLeft / 30) * 100)}%` }} />
              </div>
            </Card>

            <Card className="p-4 border-border/60">
              <div className="flex items-center gap-1 mb-2">
                {[...Array(5)].map((_, i) => <Star key={i} className="w-4 h-4 fill-amber-400 text-amber-400" />)}
                <span className="text-sm font-bold ml-1">4.9</span>
                <span className="text-xs text-muted-foreground">· 12.847 alunos</span>
              </div>
              <p className="text-xs italic text-muted-foreground">
                "Passei em medicina na UFMG. A correção de redação por IA foi o que mais me ajudou."
              </p>
              <div className="flex items-center gap-2 mt-2">
                <div className="w-7 h-7 rounded-full bg-gradient-to-br from-primary to-fuchsia-500 flex items-center justify-center text-white text-[10px] font-bold">JS</div>
                <span className="text-xs font-medium">Júlia S. · aprovada 2025</span>
              </div>
            </Card>

            <Card className="p-4 border-emerald-500/30 bg-gradient-to-br from-emerald-500/5 to-teal-500/5">
              <div className="flex gap-3">
                <div className="w-12 h-12 rounded-full bg-emerald-500/20 flex items-center justify-center flex-shrink-0">
                  <ShieldCheck className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
                </div>
                <div>
                  <div className="font-display font-bold text-sm">Garantia incondicional de 7 dias</div>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Se não amar, devolvemos 100% do seu dinheiro. Sem perguntas.
                  </p>
                </div>
              </div>
            </Card>

            <div className="text-xs text-muted-foreground space-y-1.5">
              <LiveItem name="Carlos M." city="São Paulo" minutes={2} />
              <LiveItem name="Beatriz L." city="Rio de Janeiro" minutes={5} />
              <LiveItem name="Pedro S." city="Belo Horizonte" minutes={8} />
            </div>

            <div className="flex items-center justify-center gap-3 pt-2 opacity-70">
              <Sparkles className="w-3 h-3" />
              <span className="text-[10px] uppercase tracking-wider">Aceitamos</span>
              <span className="text-[10px] font-semibold">Visa · Master · Elo · Pix</span>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}

function LiveItem({ name, city, minutes }: { name: string; city: string; minutes: number }) {
  return (
    <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-muted/30 border border-border/40">
      <Users className="w-3.5 h-3.5 text-emerald-500" />
      <span><strong className="text-foreground">{name}</strong> de {city} acabou de comprar</span>
      <Clock className="w-3 h-3 ml-auto" />
      <span>{minutes}min</span>
    </div>
  );
}
