import type { ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { useSubscription } from "@/hooks/useSubscription";
import { PremiumLockScreen, type PremiumLockScreenProps } from "@/components/PremiumLockScreen";

interface PremiumGateProps extends PremiumLockScreenProps {
  children: ReactNode;
  /** Quando true, mostra um spinner enquanto verifica a assinatura. Default: true */
  showLoading?: boolean;
}

/**
 * Envolve qualquer conteúdo premium. Se o usuário não tem assinatura ativa,
 * mostra a tela de bloqueio com CTA direto ao checkout.
 */
export function PremiumGate({ children, showLoading = true, ...lockProps }: PremiumGateProps) {
  const { isPremium, loading } = useSubscription();

  if (loading) {
    if (!showLoading) return null;
    return (
      <div
        className="min-h-[50vh] flex items-center justify-center text-muted-foreground"
        aria-busy="true"
        aria-live="polite"
      >
        <Loader2 className="w-6 h-6 animate-spin" />
      </div>
    );
  }

  if (!isPremium) {
    return <PremiumLockScreen {...lockProps} />;
  }

  return <>{children}</>;
}
