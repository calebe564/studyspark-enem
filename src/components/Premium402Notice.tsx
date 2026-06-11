import { Link } from "@tanstack/react-router";
import { Crown, Sparkles, Zap, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DEFAULT_PLAN, type CheckoutPlanKey } from "@/lib/checkout-plans";

interface Premium402NoticeProps {
  /** Contexto exibido no título (ex: "esta aula", "este simulado"). */
  context: string;
  /** Plano sugerido para pré-seleção no checkout. */
  plan?: CheckoutPlanKey;
  /** Origem usada para analytics/funil. */
  source?: string;
  /** Callback opcional para tentar novamente (ex: usuário acabou de assinar). */
  onRetry?: () => void;
  /** Variante visual: overlay (sobre player/conteúdo) ou bloco padrão. */
  variant?: "overlay" | "block";
}

/**
 * Mensagem amigável exibida quando o backend retorna 402 (sem assinatura
 * premium ativa). Inclui sugestão de plano e CTA direto para o checkout.
 */
export function Premium402Notice({
  context,
  plan,
  source,
  onRetry,
  variant = "block",
}: Premium402NoticeProps) {
  const resolvedPlan = plan ?? DEFAULT_PLAN;
  const resolvedSource = source ?? "premium_402";

  const wrapperClass =
    variant === "overlay"
      ? "absolute inset-0 flex items-center justify-center bg-gradient-to-br from-black/85 via-black/80 to-black/70 backdrop-blur-sm p-6"
      : "w-full p-6";

  return (
    <div className={wrapperClass} role="alert" aria-live="polite">
      <div className="max-w-md w-full text-center space-y-4 text-white">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-amber-400/15 ring-1 ring-amber-400/40">
          <Crown className="w-7 h-7 text-amber-300" aria-hidden="true" />
        </div>

        <div className="space-y-1.5">
          <h3 className="text-lg font-semibold tracking-tight">
            Conteúdo exclusivo do plano Premium
          </h3>
          <p className="text-sm text-white/75 leading-relaxed">
            Para acessar {context}, ative o plano <strong>Norta Academy Elite Anual</strong>{" "}
            e desbloqueie aulas completas, simulados oficiais e correção de
            redação ilimitada.
          </p>
        </div>

        <ul className="text-left text-xs text-white/70 space-y-1.5 bg-white/5 rounded-lg p-3 ring-1 ring-white/10">
          <li className="flex items-center gap-2">
            <Sparkles className="w-3.5 h-3.5 text-amber-300 flex-shrink-0" />
            Acesso completo a todas as aulas e simulados
          </li>
          <li className="flex items-center gap-2">
            <Zap className="w-3.5 h-3.5 text-amber-300 flex-shrink-0" />
            Correção de redação com IA e plano personalizado
          </li>
        </ul>

        <div className="flex flex-col sm:flex-row gap-2 justify-center pt-1">
          <Button
            asChild
            size="lg"
            className="bg-amber-400 hover:bg-amber-300 text-black font-semibold"
          >
            <Link
              to="/checkout"
              search={{ plan: resolvedPlan, source: resolvedSource }}
            >
              <Crown className="w-4 h-4 mr-1.5" />
              Fazer upgrade agora
            </Link>
          </Button>
          {onRetry && (
            <Button
              size="lg"
              variant="ghost"
              className="text-white/80 hover:text-white hover:bg-white/10"
              onClick={onRetry}
            >
              <RefreshCw className="w-4 h-4 mr-1.5" />
              Já assinei
            </Button>
          )}
        </div>

        <p className="text-[11px] text-white/50">
          Cancelamento a qualquer momento. Garantia de 7 dias.
        </p>
      </div>
    </div>
  );
}

/**
 * Detecta se um erro lançado por uma server function é um 402 (premium
 * required). Server fns lançam `new Response(..., { status: 402 })`, que
 * o cliente recebe como Error com a mensagem do body — também checamos
 * propriedades `.status`/`.statusCode` por robustez.
 */
export function isPremium402Error(err: unknown): boolean {
  if (!err) return false;
  const anyErr = err as { status?: number; statusCode?: number; message?: string };
  if (anyErr.status === 402 || anyErr.statusCode === 402) return true;
  const msg = anyErr.message ?? String(err);
  return /402|assinatura premium necess/i.test(msg);
}
