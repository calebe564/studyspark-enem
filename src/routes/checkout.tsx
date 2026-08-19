import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  ShieldCheck,
  Lock,
  Check,
  AlertCircle,
  CreditCard,
  QrCode,
  Crown,
  Zap,
  TrendingDown,
  ArrowLeft,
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
  getPlanDisplay,
  togglePlanBilling,
  type CheckoutPlanKey,
  type BillingCycle,
} from "@/lib/checkout-plans";
import { trackFunnelStep, resolveContext } from "@/lib/analytics";

type CheckoutSearch = {
  plan?: CheckoutPlanKey;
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
      { title: "Checkout Seguro | PROVAZ" },
      { name: "description", content: "Finalize sua assinatura com pagamento 100% seguro. Cartão ou PIX." },
    ],
  }),
});

function CheckoutPage() {
  const { plan: planParam, source, from } = Route.useSearch();
  const plan = planParam ?? DEFAULT_PLAN;
  const navigate = useNavigate();
  const display = getPlanDisplay(plan);
  const priceId = resolvePriceId(plan);

  const [method, setMethod] = useState<"card" | "pix">("card");
  const [showCheckout, setShowCheckout] = useState(false);
  const [user, setUser] = useState<{ id: string; email: string | null } | null>(null);
  const [loadingUser, setLoadingUser] = useState(true);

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
    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    trackFunnelStep("checkout_started", {
      context: resolveContext(source),
      source: source ?? "checkout",
      from,
      plan,
    });
  }, [source, from, plan]);

  // Reset embedded checkout when the user changes plan/method
  useEffect(() => {
    setShowCheckout(false);
  }, [plan, method]);

  const fmt = (n: number) =>
    n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

  const switchBilling = (billing: BillingCycle) => {
    const nextPlan = togglePlanBilling(plan, billing);
    navigate({
      to: "/checkout",
      search: { plan: nextPlan, source, from },
      replace: true,
    });
  };

  const TierIcon = display.tier === "elite" ? Crown : Zap;
  const annualSavings = display.fullPrice ? display.fullPrice - display.total : 0;
  const annualSavingsPct = display.fullPrice
    ? Math.round((annualSavings / display.fullPrice) * 100)
    : 0;

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-primary/5">
      <PaymentTestModeBanner />

      {/* Top trust bar */}
      <div className="bg-emerald-500/10 border-b border-emerald-500/20 text-center py-2 text-xs font-medium flex items-center justify-center gap-2">
        <Lock className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
        <span>Conexão segura · Pagamento processado por Stripe · PCI-DSS</span>
      </div>

      <header className="max-w-5xl mx-auto px-4 sm:px-6 py-5 flex items-center justify-between">
        <Link to="/pricing" className="text-sm text-muted-foreground hover:text-foreground flex items-center gap-1.5">
          <ArrowLeft className="w-4 h-4" /> Voltar para planos
        </Link>
        <Link to="/" className="font-display font-bold flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-gradient-cta flex items-center justify-center text-white text-xs font-bold">N</div>
          PROVAZ
        </Link>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 pb-16">
        <div className="text-center mb-8">
          <h1 className="font-display font-bold text-2xl md:text-3xl">
            Finalize sua assinatura
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Menos de 1 minuto. Cancele quando quiser.
          </p>
        </div>

        <div className="grid lg:grid-cols-[1fr_400px] gap-6">
          {/* LEFT - payment */}
          <div className="space-y-5 order-2 lg:order-1">
            {/* Billing toggle */}
            <Card className="p-5 border-border/60">
              <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">
                Forma de cobrança
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => switchBilling("monthly")}
                  className={`text-left rounded-xl border-2 p-4 transition-all ${
                    display.billing === "monthly"
                      ? "border-primary bg-primary/5 shadow-sm"
                      : "border-border hover:border-border/80"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-sm">Mensal</span>
                    {display.billing === "monthly" && (
                      <div className="w-4 h-4 rounded-full bg-primary flex items-center justify-center">
                        <Check className="w-3 h-3 text-primary-foreground" />
                      </div>
                    )}
                  </div>
                  <div className="text-xs text-muted-foreground mt-1">Renova todo mês</div>
                </button>
                <button
                  type="button"
                  onClick={() => switchBilling("annual")}
                  className={`text-left rounded-xl border-2 p-4 transition-all relative ${
                    display.billing === "annual"
                      ? "border-primary bg-primary/5 shadow-sm"
                      : "border-border hover:border-border/80"
                  }`}
                >
                  <Badge className="absolute -top-2 right-3 bg-success text-white text-[10px] px-1.5 py-0">
                    Economize 38%
                  </Badge>
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-sm">Anual</span>
                    {display.billing === "annual" && (
                      <div className="w-4 h-4 rounded-full bg-primary flex items-center justify-center">
                        <Check className="w-3 h-3 text-primary-foreground" />
                      </div>
                    )}
                  </div>
                  <div className="text-xs text-muted-foreground mt-1">12 meses, pago 1× no ano</div>
                </button>
              </div>
            </Card>

            {/* Payment method */}
            <Card className="p-5 border-border/60">
              <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">
                Forma de pagamento
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setMethod("card")}
                  className={`flex items-center gap-3 rounded-xl border-2 p-4 transition-all ${
                    method === "card"
                      ? "border-primary bg-primary/5 shadow-sm"
                      : "border-border hover:border-border/80"
                  }`}
                >
                  <CreditCard className={`w-5 h-5 ${method === "card" ? "text-primary" : "text-muted-foreground"}`} />
                  <div className="text-left">
                    <div className="font-semibold text-sm">Cartão de crédito</div>
                    <div className="text-xs text-muted-foreground">Visa · Master · Elo</div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setMethod("pix")}
                  className={`flex items-center gap-3 rounded-xl border-2 p-4 transition-all ${
                    method === "pix"
                      ? "border-primary bg-primary/5 shadow-sm"
                      : "border-border hover:border-border/80"
                  }`}
                >
                  <QrCode className={`w-5 h-5 ${method === "pix" ? "text-primary" : "text-muted-foreground"}`} />
                  <div className="text-left">
                    <div className="font-semibold text-sm">PIX</div>
                    <div className="text-xs text-muted-foreground">Aprovação imediata</div>
                  </div>
                </button>
              </div>
            </Card>

            {/* Confirm / embedded checkout */}
            <Card className="p-5 border-border/60">
              {!showCheckout && (
                <>
                  {!user && !loadingUser && (
                    <div className="mb-4 p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-sm flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 text-amber-600 mt-0.5 flex-shrink-0" />
                      <span>
                        Você precisa estar logado para assinar.{" "}
                        <Link to="/auth" className="underline font-medium">
                          Entrar agora
                        </Link>
                        .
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
                    {loadingUser
                      ? "Carregando..."
                      : `Pagar ${fmt(display.total)} com ${method === "card" ? "cartão" : "PIX"}`}
                  </Button>
                  <p className="text-[11px] text-center text-muted-foreground mt-3">
                    O formulário seguro do Stripe abrirá abaixo. {method === "pix" && "Selecione PIX no formulário."}
                  </p>
                </>
              )}

              {showCheckout && user && (
                <div className="rounded-lg overflow-hidden bg-white">
                  <StripeEmbeddedCheckout
                    priceId={priceId}
                    returnUrl={`${window.location.origin}/checkout/return?session_id={CHECKOUT_SESSION_ID}${
                      source ? `&source=${encodeURIComponent(source)}` : ""
                    }${from ? `&from=${encodeURIComponent(from)}` : ""}&plan=${encodeURIComponent(plan)}`}
                  />
                </div>
              )}
            </Card>

            {/* Trust badges */}
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="p-3 rounded-lg bg-muted/30 border border-border/40">
                <ShieldCheck className="w-5 h-5 mx-auto text-emerald-500 mb-1" />
                <div className="text-[10px] font-semibold">Compra protegida</div>
              </div>
              <div className="p-3 rounded-lg bg-muted/30 border border-border/40">
                <Lock className="w-5 h-5 mx-auto text-blue-500 mb-1" />
                <div className="text-[10px] font-semibold">SSL 256 bits</div>
              </div>
              <div className="p-3 rounded-lg bg-muted/30 border border-border/40">
                <ShieldCheck className="w-5 h-5 mx-auto text-amber-500 mb-1" />
                <div className="text-[10px] font-semibold">Garantia 7 dias</div>
              </div>
            </div>

            <p className="text-[11px] text-center text-muted-foreground">
              Ao continuar, você concorda com os{" "}
              <Link to="/" className="underline">
                Termos
              </Link>{" "}
              e{" "}
              <Link to="/" className="underline">
                Política de Privacidade
              </Link>
              .
            </p>
          </div>

          {/* RIGHT - order summary */}
          <aside className="space-y-4 order-1 lg:order-2 lg:sticky lg:top-6 lg:self-start">
            <Card className="overflow-hidden border-border/60 shadow-xl">
              <div
                className={`p-5 text-white relative ${
                  display.tier === "elite"
                    ? "bg-gradient-to-br from-amber-500 via-orange-500 to-rose-500"
                    : "bg-gradient-to-br from-primary via-fuchsia-500 to-violet-500"
                }`}
              >
                <Badge className="bg-white/20 text-white border-white/30 backdrop-blur mb-3">
                  <TierIcon className="w-3 h-3 mr-1" />
                  {display.tier === "elite" ? "ELITE" : "PREMIUM"}
                </Badge>
                <h3 className="font-display font-bold text-2xl">{display.name}</h3>
                <p className="text-sm opacity-90 mt-1">{display.tagline}</p>
              </div>

              <div className="p-5 space-y-4">
                {/* Price block */}
                <div className="space-y-1">
                  <div className="text-xs uppercase tracking-wider text-muted-foreground">
                    {display.billing === "annual" ? "Plano anual" : "Plano mensal"}
                  </div>
                  <div className="flex items-baseline gap-2">
                    {display.fullPrice && (
                      <span className="text-sm line-through text-muted-foreground">
                        {fmt(display.fullPrice)}
                      </span>
                    )}
                    <span className="font-display font-bold text-3xl text-gradient">
                      {fmt(display.total)}
                    </span>
                    <span className="text-sm text-muted-foreground">
                      /{display.billing === "annual" ? "ano" : "mês"}
                    </span>
                  </div>
                  {display.billing === "annual" && (
                    <div className="text-xs text-muted-foreground">
                      Equivale a <strong>{fmt(display.monthlyEquivalent)}</strong>/mês
                    </div>
                  )}
                </div>

                {/* Annual savings */}
                {display.billing === "annual" && annualSavings > 0 && (
                  <div className="flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 rounded-lg px-3 py-2">
                    <TrendingDown className="w-3.5 h-3.5" />
                    Você economiza <strong>{fmt(annualSavings)}</strong> ({annualSavingsPct}% OFF)
                  </div>
                )}

                {/* Benefits */}
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
                    Incluído
                  </div>
                  <ul className="space-y-1.5 text-sm">
                    {display.benefits.map((b) => (
                      <li key={b} className="flex gap-2">
                        <Check className="w-4 h-4 text-emerald-500 flex-shrink-0 mt-0.5" />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Total */}
                <div className="border-t border-border/60 pt-4 flex items-baseline justify-between">
                  <span className="text-sm font-semibold">Total hoje</span>
                  <span className="font-display font-bold text-2xl">{fmt(display.total)}</span>
                </div>
              </div>
            </Card>

            <Card className="p-4 border-emerald-500/30 bg-gradient-to-br from-emerald-500/5 to-teal-500/5">
              <div className="flex gap-3">
                <div className="w-10 h-10 rounded-full bg-emerald-500/20 flex items-center justify-center flex-shrink-0">
                  <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                </div>
                <div>
                  <div className="font-display font-bold text-sm">Garantia de 7 dias</div>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Se não amar, devolvemos 100% do seu dinheiro.
                  </p>
                </div>
              </div>
            </Card>
          </aside>
        </div>
      </main>
    </div>
  );
}
