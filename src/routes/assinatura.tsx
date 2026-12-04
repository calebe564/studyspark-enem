import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  Crown, Sparkles, Calendar, CalendarCheck, CalendarX, CreditCard,
  ShieldCheck, Loader2, RefreshCw, AlertTriangle, CheckCircle2, Clock, Link2,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { useSubscription, type SubscriptionStatus } from "@/hooks/useSubscription";
import { SubscriptionCard } from "@/components/SubscriptionCard";
import { claimCaktoPayment } from "@/lib/cakto-reconcile.functions";

export const Route = createFileRoute("/assinatura")({
  head: () => ({
    meta: [
      { title: "Minha Assinatura - PROVAZ" },
      { name: "description", content: "Acompanhe seu plano, status e datas da sua assinatura PROVAZ." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AssinaturaPage,
});

const STATUS_LABEL: Record<SubscriptionStatus, string> = {
  active: "Ativa",
  trialing: "Em teste gratuito",
  past_due: "Pagamento pendente",
  canceled: "Cancelada",
  inactive: "Inativa",
};

const PLAN_LABEL: Record<string, string> = {
  pro_monthly: "Premium mensal",
  pro_yearly: "Premium anual",
  premium_monthly: "Premium mensal",
  premium_annual: "Premium anual",
  premium_yearly: "Premium anual",
  premium: "Premium",
  elite_monthly: "Elite mensal",
  elite_annual: "Elite anual",
  elite_yearly: "Elite anual",
  elite: "Elite",
  founder: "Founder",
};

function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" });
}

function daysUntil(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const end = new Date(iso).getTime();
  if (Number.isNaN(end)) return null;
  return Math.ceil((end - Date.now()) / 86_400_000);
}

function AssinaturaPage() {
  const { subscription, isPremium, isFounder, status, plan, currentPeriodEnd, cancelAtPeriodEnd, loading, refresh } =
    useSubscription();

  const planLabel = plan ? (PLAN_LABEL[plan] ?? plan) : isPremium ? "Premium" : "Free";
  const periodEndDays = daysUntil(currentPeriodEnd);
  const provider = subscription?.cakto_transaction_id
    ? "Cakto"
    : subscription?.stripe_subscription_id
      ? "Stripe"
      : subscription
        ? "Manual"
        : null;

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="container max-w-3xl mx-auto px-4 py-10 space-y-6">
        <header className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold flex items-center gap-2">
              <Crown className="w-6 h-6 text-primary" />
              Minha assinatura
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Acompanhe seu plano, o status e as datas do seu ciclo de cobrança.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={() => refresh()} disabled={loading}>
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
            <span className="ml-1.5">Atualizar</span>
          </Button>
        </header>

        {/* Cartão principal com ações (gerenciar / reativar / conhecer) */}
        <SubscriptionCard />

        {/* Detalhes do ciclo */}
        <Card className="p-6">
          <h2 className="font-display font-bold text-lg mb-4">Detalhes do ciclo</h2>
          {loading ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="w-4 h-4 animate-spin" /> Carregando…
            </div>
          ) : (
            <dl className="grid sm:grid-cols-2 gap-4">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                  <Sparkles className="w-4 h-4 text-primary" />
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Plano</dt>
                  <dd className="text-sm font-medium flex items-center gap-2 flex-wrap">
                    {planLabel}
                    {isPremium && <Badge className="bg-primary/15 text-primary border-primary/30">PREMIUM</Badge>}
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                  {status === "past_due" ? (
                    <AlertTriangle className="w-4 h-4 text-destructive" />
                  ) : status === "active" || status === "trialing" ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  ) : (
                    <Clock className="w-4 h-4 text-muted-foreground" />
                  )}
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Status</dt>
                  <dd className="text-sm font-medium">{isFounder ? "Ativa" : STATUS_LABEL[status]}</dd>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                  <Calendar className="w-4 h-4 text-primary" />
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Início do período atual</dt>
                  <dd className="text-sm font-medium">{formatDate(subscription?.current_period_start)}</dd>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                  {cancelAtPeriodEnd || status === "canceled" ? (
                    <CalendarX className="w-4 h-4 text-amber-500" />
                  ) : (
                    <CalendarCheck className="w-4 h-4 text-primary" />
                  )}
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">
                    {cancelAtPeriodEnd || status === "canceled" ? "Acesso garantido até" : "Próxima cobrança"}
                  </dt>
                  <dd className="text-sm font-medium">
                    {formatDate(currentPeriodEnd)}
                    {periodEndDays !== null && periodEndDays >= 0 && (
                      <span className="text-xs text-muted-foreground ml-1.5">
                        ({periodEndDays === 0 ? "termina hoje" : `faltam ${periodEndDays} dias`})
                      </span>
                    )}
                  </dd>
                </div>
              </div>

              {provider && (
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                    <CreditCard className="w-4 h-4 text-primary" />
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Pagamento processado por</dt>
                    <dd className="text-sm font-medium">{provider}</dd>
                  </div>
                </div>
              )}

              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-4 h-4 text-primary" />
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Garantia</dt>
                  <dd className="text-sm font-medium">7 dias de garantia em novas assinaturas</dd>
                </div>
              </div>
            </dl>
          )}
        </Card>

        {!isPremium && !loading && (
          <Card className="p-6 bg-gradient-to-br from-primary/5 to-transparent border-primary/20 text-center">
            <p className="text-sm text-muted-foreground mb-4">
              Com o Premium você desbloqueia simulados completos, correção de redação com IA e trilhas avançadas.
            </p>
            <Button asChild className="bg-gradient-cta shadow-glow">
              <Link to="/pricing">
                <Crown className="w-4 h-4 mr-1.5" />
                Ver planos
              </Link>
            </Button>
          </Card>
        )}

        {!isPremium && !loading && <ClaimCaktoPaymentCard onClaimed={() => refresh()} />}
      </main>
    </div>
  );
}

function ClaimCaktoPaymentCard({ onClaimed }: { onClaimed: () => void }) {
  const claim = useServerFn(claimCaktoPayment);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const submit = async () => {
    if (!email.trim()) return;
    setBusy(true);
    setMessage(null);
    try {
      const r = await claim({ data: { paymentEmail: email.trim().toLowerCase() } });
      if (r.ok) {
        setMessage({
          ok: true,
          text: `Pagamento vinculado! Plano ${r.planLabel} ativo até ${formatDate(r.periodEnd)}.`,
        });
        onClaimed();
      } else {
        setMessage({ ok: false, text: r.message });
      }
    } catch {
      setMessage({ ok: false, text: "Não foi possível verificar o pagamento. Tente novamente." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="p-6">
      <h2 className="font-display font-bold text-lg">Pagou com outro e-mail?</h2>
      <p className="text-sm text-muted-foreground mt-1">
        Se você assinou com um e-mail diferente do da sua conta, informe aqui o e-mail usado no
        pagamento para vincular a assinatura a esta conta.
      </p>
      <div className="mt-4 flex flex-col sm:flex-row gap-2">
        <Input
          type="email"
          placeholder="e-mail usado no pagamento"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") void submit();
          }}
          disabled={busy}
        />
        <Button onClick={() => void submit()} disabled={busy || !email.trim()} className="gap-2">
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Link2 className="w-4 h-4" />}
          Vincular pagamento
        </Button>
      </div>
      {message && (
        <p className={`mt-3 text-sm ${message.ok ? "text-emerald-600" : "text-destructive"}`}>
          {message.text}
        </p>
      )}
    </Card>
  );
}
