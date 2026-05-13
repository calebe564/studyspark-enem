import { createFileRoute, Link } from "@tanstack/react-router";
import { CheckCircle2 } from "lucide-react";

export const Route = createFileRoute("/checkout/return")({
  validateSearch: (search: Record<string, unknown>): { session_id?: string } => ({
    session_id: typeof search.session_id === "string" ? search.session_id : undefined,
  }),
  component: CheckoutReturn,
});

function CheckoutReturn() {
  const { session_id: sessionId } = Route.useSearch();
  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-gradient-to-br from-background to-primary/5">
      <div className="max-w-md text-center space-y-4">
        <CheckCircle2 className="w-16 h-16 text-emerald-500 mx-auto" />
        <h1 className="font-display font-bold text-3xl">
          {sessionId ? "Pagamento confirmado!" : "Sessão não encontrada"}
        </h1>
        <p className="text-muted-foreground">
          {sessionId
            ? "Bem-vindo ao Bom Estudo Premium. Seu acesso será liberado em instantes."
            : "Não conseguimos identificar sua sessão de pagamento."}
        </p>
        <Link
          to="/dashboard"
          className="inline-block px-6 py-3 rounded-lg bg-primary text-primary-foreground font-semibold hover:opacity-90"
        >
          Ir para o dashboard
        </Link>
      </div>
    </div>
  );
}
