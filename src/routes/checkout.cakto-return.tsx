// Página de retorno do checkout Cakto (planos).
// A Cakto redireciona para cá após a aprovação quando o produto tem
// "Redirecionar após o pagamento" configurado com
// https://studyspark-enem.lovable.app/checkout/cakto-return?callback={{callback}}
// (ver docs da Cakto: redirect pós-pagamento). O token `callback` identifica
// a sessão de checkout; sem ele, a página verifica a assinatura da conta
// logada. IMPORTANTE: esta página só LÊ o status — nunca concede acesso;
// a liberação real vem do webhook da Cakto.
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { CheckCircle2, Loader2, XCircle, AlertTriangle, Clock } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { getCaktoReturnStatus, type CaktoReturnStatus } from "@/lib/cakto-reconcile.functions";
import { useAuth } from "@/hooks/useAuth";

export const Route = createFileRoute("/checkout/cakto-return")({
  validateSearch: (search: Record<string, unknown>): { callback?: string } => ({
    callback: typeof search.callback === "string" ? search.callback.slice(0, 255) : undefined,
  }),
  component: CaktoReturn,
});

function fmtDate(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" });
}

function CaktoReturn() {
  const { callback } = Route.useSearch();
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const fetchStatus = useServerFn(getCaktoReturnStatus);
  const [status, setStatus] = useState<CaktoReturnStatus | null>(null);
  const [checking, setChecking] = useState(true);
  const ranRef = useRef(false);

  useEffect(() => {
    if (ranRef.current) return;
    if (authLoading) return;
    ranRef.current = true;

    if (!user) {
      const back = callback
        ? `/checkout/cakto-return?callback=${encodeURIComponent(callback)}`
        : "/checkout/cakto-return";
      toast.error("Faça login para confirmar sua assinatura.");
      navigate({ to: "/auth", search: { redirect: back } as Record<string, string> });
      return;
    }

    let cancelled = false;
    // O webhook pode levar alguns segundos para gravar a assinatura:
    // verifica agora e repete enquanto estiver pendente (até ~30s).
    const delays = [0, 2000, 5000, 10000, 20000];
    const timers: ReturnType<typeof setTimeout>[] = [];
    const check = async (attempt: number) => {
      try {
        const r = await fetchStatus({ data: { callback } });
        if (cancelled) return;
        setStatus(r);
        setChecking(false);
        if (r.kind === "pending" && attempt < delays.length - 1) {
          timers.push(setTimeout(() => void check(attempt + 1), delays[attempt + 1]));
        }
      } catch {
        if (cancelled) return;
        setChecking(false);
        setStatus({ kind: "unknown" });
      }
    };
    void check(0);
    return () => {
      cancelled = true;
      timers.forEach(clearTimeout);
    };
  }, [authLoading, user, callback, fetchStatus, navigate]);

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-gradient-to-br from-background to-primary/5">
      <div className="max-w-md w-full text-center space-y-4" aria-live="polite">
        {checking || !status ? (
          <>
            <Loader2 className="w-12 h-12 text-primary mx-auto animate-spin" />
            <h1 className="font-display font-bold text-2xl">Confirmando sua assinatura…</h1>
            <p className="text-muted-foreground">Só um instante.</p>
          </>
        ) : status.kind === "active" ? (
          <>
            <CheckCircle2 className="w-16 h-16 text-emerald-500 mx-auto" />
            <h1 className="font-display font-bold text-3xl">Assinatura ativa!</h1>
            <p className="text-muted-foreground">
              Bem-vindo ao PROVAZ {status.planLabel}. Seu acesso está válido até{" "}
              {fmtDate(status.periodEnd)}.
            </p>
            <Button asChild className="mt-2">
              <Link to="/dashboard">Ir para o dashboard</Link>
            </Button>
          </>
        ) : status.kind === "pending" ? (
          <>
            <Clock className="w-16 h-16 text-amber-500 mx-auto" />
            <h1 className="font-display font-bold text-2xl">Pagamento em processamento</h1>
            <p className="text-muted-foreground">
              Sua compra do plano {status.planLabel} ainda está sendo confirmada. Isso pode levar
              alguns minutos — o acesso é liberado automaticamente assim que o pagamento for
              aprovado.
            </p>
            <p className="text-sm text-muted-foreground">
              Pagou com um e-mail diferente do da sua conta? Vincule o pagamento em{" "}
              <Link to="/assinatura" className="text-primary underline underline-offset-2">
                Minha assinatura
              </Link>
              .
            </p>
            <div className="flex gap-2 justify-center">
              <Button asChild>
                <Link to="/dashboard">Ir para o dashboard</Link>
              </Button>
              <Button asChild variant="outline">
                <Link to="/assinatura">Ver minha assinatura</Link>
              </Button>
            </div>
          </>
        ) : status.kind === "mismatch" ? (
          <>
            <AlertTriangle className="w-16 h-16 text-amber-500 mx-auto" />
            <h1 className="font-display font-bold text-2xl">Compra de outra conta</h1>
            <p className="text-muted-foreground">
              Esta compra foi feita a partir de outra conta. Entre com a conta usada na compra
              para ver a assinatura.
            </p>
            <Button asChild>
              <Link to="/auth">Trocar de conta</Link>
            </Button>
          </>
        ) : (
          <>
            <XCircle className="w-16 h-16 text-destructive mx-auto" />
            <h1 className="font-display font-bold text-2xl">Não encontramos sua compra</h1>
            <p className="text-muted-foreground">
              Não há uma compra associada a este link. Se você acabou de pagar, aguarde alguns
              minutos e confira em Minha assinatura — ou fale com o suporte.
            </p>
            <div className="flex gap-2 justify-center">
              <Button asChild>
                <Link to="/assinatura">Ver minha assinatura</Link>
              </Button>
              <Button asChild variant="outline">
                <Link to="/dashboard">Ir para o dashboard</Link>
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
