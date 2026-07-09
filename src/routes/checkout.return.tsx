import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { CheckCircle2, Loader2, XCircle, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { getCheckoutSessionStatus } from "@/utils/payments.functions";
import { getStripeEnvironment } from "@/lib/stripe";
import { useAuth } from "@/hooks/useAuth";
import { useSubscription } from "@/hooks/useSubscription";
import { track, trackFunnelStep, resolveContext } from "@/lib/analytics";

type ViewState =
  | { kind: "loading" }
  | { kind: "success" }
  | { kind: "pending" }
  | { kind: "error"; message: string };

export const Route = createFileRoute("/checkout/return")({
  validateSearch: (search: Record<string, unknown>): {
    session_id?: string;
    source?: string;
    from?: string;
    plan?: string;
  } => ({
    session_id: typeof search.session_id === "string" ? search.session_id : undefined,
    source: typeof search.source === "string" ? search.source.slice(0, 64) : undefined,
    from: typeof search.from === "string" ? search.from.slice(0, 128) : undefined,
    plan: typeof search.plan === "string" ? search.plan.slice(0, 64) : undefined,
  }),
  component: CheckoutReturn,
});

function CheckoutReturn() {
  const { session_id: sessionId, source, from, plan } = Route.useSearch();
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const { refresh: refreshSubscription } = useSubscription();
  const fetchStatus = useServerFn(getCheckoutSessionStatus);
  const [state, setState] = useState<ViewState>({ kind: "loading" });
  const ranRef = useRef(false);

  useEffect(() => {
    if (ranRef.current) return;
    if (authLoading) return;

    if (!sessionId) {
      ranRef.current = true;
      const message = "Sessão de pagamento não encontrada.";
      setState({ kind: "error", message });
      toast.error(message);
      const t = setTimeout(() => navigate({ to: "/dashboard" }), 2500);
      return () => clearTimeout(t);
    }

    if (!user) {
      ranRef.current = true;
      const message = "Faça login para confirmar seu pagamento.";
      setState({ kind: "error", message });
      toast.error(message);
      const t = setTimeout(
        () => navigate({ to: "/auth", search: { redirect: `/checkout/return?session_id=${sessionId}` } as Record<string, string> }),
        2000,
      );
      return () => clearTimeout(t);
    }

    ranRef.current = true;
    (async () => {
      const ctx = resolveContext(source);
      const trackFailure = (reason: string, extra: Record<string, unknown> = {}) => {
        trackFunnelStep("checkout_failed", {
          context: ctx,
          source: source ?? "checkout",
          from,
          plan,
          sessionId,
          reason,
          ...extra,
        });
      };

      try {
        const result = await fetchStatus({
          data: { sessionId, environment: getStripeEnvironment() },
        });

        if (!result.belongsToUser) {
          const message = "Esta sessão de pagamento não pertence à sua conta.";
          setState({ kind: "error", message });
          toast.error(message);
          trackFailure("session_mismatch", {
            status: result.status,
            paymentStatus: result.paymentStatus,
          });
          setTimeout(() => navigate({ to: "/dashboard" }), 3000);
          return;
        }

        const paid =
          result.status === "complete" &&
          (result.paymentStatus === "paid" || result.paymentStatus === "no_payment_required");

        if (paid) {
          setState({ kind: "success" });
          track("checkout_completed", {
            context: ctx,
            source,
            from,
            plan,
            sessionId,
            userId: user.id,
          });
          // Funil: conversão final
          trackFunnelStep("checkout_completed", {
            context: ctx,
            source: source ?? "checkout",
            from,
            plan,
            sessionId,
          });
          toast.success("Pagamento confirmado! Seu acesso premium está sendo liberado.");
          // Refetch imediato + retries curtos: o webhook do Stripe pode
          // levar 1-3s para gravar a linha em `subscriptions`. Fazemos
          // pooling agressivo aqui para o overlay/paywall cair na hora.
          void refreshSubscription();
          const retries = [800, 1600, 3000, 5000];
          retries.forEach((ms) => setTimeout(() => { void refreshSubscription(); }, ms));
          setTimeout(() => navigate({ to: "/dashboard", search: { checkout: "success" } as Record<string, string> }), 2200);
          return;
        }

        if (result.status === "open") {
          setState({ kind: "pending" });
          toast("Pagamento ainda em processamento.", {
            description: "Vamos avisar você assim que for confirmado.",
          });
          // Funil: usuário voltou sem concluir (provável cancelamento/abandono)
          trackFailure("abandoned_open_session", {
            status: result.status,
            paymentStatus: result.paymentStatus,
          });
          setTimeout(() => navigate({ to: "/dashboard" }), 3000);
          return;
        }

        const isExpired = result.status === "expired";
        const message = isExpired
          ? "Esta sessão de pagamento expirou. Tente novamente."
          : "Não conseguimos confirmar o pagamento.";
        setState({ kind: "error", message });
        toast.error(message);
        trackFailure(
          isExpired
            ? "session_expired"
            : result.paymentStatus === "unpaid"
              ? "payment_unpaid"
              : "payment_not_confirmed",
          { status: result.status, paymentStatus: result.paymentStatus },
        );
        setTimeout(() => navigate({ to: "/pricing" }), 3000);
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Erro ao verificar sua sessão de pagamento.";
        setState({ kind: "error", message });
        toast.error(message);
        trackFailure("status_lookup_error", {
          error: err instanceof Error ? err.message : String(err),
        });
        setTimeout(() => navigate({ to: "/dashboard" }), 3000);
      }
    })();
  }, [sessionId, user, authLoading, fetchStatus, navigate, source, from, plan, refreshSubscription]);

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-gradient-to-br from-background to-primary/5">
      <div className="max-w-md w-full text-center space-y-4" aria-live="polite">
        {state.kind === "loading" && (
          <>
            <Loader2 className="w-12 h-12 text-primary mx-auto animate-spin" />
            <h1 className="font-display font-bold text-2xl">Confirmando seu pagamento…</h1>
            <p className="text-muted-foreground">Só um instante.</p>
          </>
        )}
        {state.kind === "success" && (
          <>
            <CheckCircle2 className="w-16 h-16 text-emerald-500 mx-auto" />
            <h1 className="font-display font-bold text-3xl">Pagamento confirmado!</h1>
            <p className="text-muted-foreground">
              Bem-vindo ao PROVAZ Premium. Estamos te levando para o dashboard.
            </p>
          </>
        )}
        {state.kind === "pending" && (
          <>
            <Loader2 className="w-12 h-12 text-amber-500 mx-auto animate-spin" />
            <h1 className="font-display font-bold text-2xl">Quase lá</h1>
            <p className="text-muted-foreground">
              Seu pagamento ainda está sendo processado. Vamos te redirecionar ao dashboard.
            </p>
          </>
        )}
        {state.kind === "error" && (
          <>
            {state.message.toLowerCase().includes("não pertence") ? (
              <AlertTriangle className="w-16 h-16 text-amber-500 mx-auto" />
            ) : (
              <XCircle className="w-16 h-16 text-destructive mx-auto" />
            )}
            <h1 className="font-display font-bold text-2xl">Não foi possível confirmar</h1>
            <p className="text-muted-foreground">{state.message}</p>
          </>
        )}
      </div>
    </div>
  );
}
