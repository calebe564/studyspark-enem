import { Link } from "@tanstack/react-router";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  Crown, Lock, Check, Sparkles, ChevronRight, Flame, ShieldCheck,
} from "lucide-react";

interface Props {
  open: boolean;
  onClose: () => void;
}

export function PremiumUpsellModal({ open, onClose }: Props) {
  const benefits = [
    "Plano de estudo 100% personalizado por IA",
    "Simulados ilimitados com correção detalhada",
    "Redação PRO com nota e devolutiva",
    "Revisão espaçada automática",
    "Aulas exclusivas e trilhas premium",
    "Certificados e badges especiais",
  ];

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-2xl p-0 overflow-hidden border-2 border-primary/30 shadow-glow">
        <div className="relative bg-gradient-cta text-white px-6 py-8 sm:px-10 sm:py-10 overflow-hidden">
          <div className="absolute inset-0 bg-gradient-glow opacity-40 pointer-events-none" />
          <div className="relative">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 backdrop-blur text-xs font-semibold mb-4">
              <Lock className="w-3 h-3" /> SUA ASSINATURA ESTÁ INATIVA
            </div>
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold leading-tight mb-3">
              Reative o <span className="underline decoration-wavy decoration-white/60">Norta Academy Premium</span> e volte a evoluir hoje
            </h2>
            <p className="text-white/90 text-sm sm:text-base max-w-lg">
              Seu acesso aos recursos completos está bloqueado. Desbloqueie em segundos e continue de onde parou.
            </p>
          </div>
        </div>

        <div className="px-6 py-6 sm:px-10 sm:py-8 bg-card">
          <div className="grid sm:grid-cols-2 gap-2 mb-6">
            {benefits.map((b) => (
              <div key={b} className="flex items-start gap-2 text-sm">
                <div className="mt-0.5 w-5 h-5 rounded-full bg-success/15 flex items-center justify-center shrink-0">
                  <Check className="w-3 h-3 text-success" />
                </div>
                <span>{b}</span>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3 mb-5 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1"><Flame className="w-3.5 h-3.5 text-warning" /> Oferta por tempo limitado</span>
            <span className="inline-flex items-center gap-1"><ShieldCheck className="w-3.5 h-3.5 text-success" /> 7 dias de garantia</span>
            <span className="inline-flex items-center gap-1"><Sparkles className="w-3.5 h-3.5 text-primary" /> Cancele quando quiser</span>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <Button
              size="lg"
              className="flex-1 bg-gradient-cta shadow-glow hover:opacity-90 text-base h-12 sm:h-14 animate-[pulse-glow_2.5s_ease-in-out_infinite]"
              asChild
            >
              <Link to="/checkout" onClick={onClose}>
                <Crown className="w-5 h-5 mr-1" /> Desbloquear agora <ChevronRight className="w-5 h-5 ml-1" />
              </Link>
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="h-12 sm:h-14"
              asChild
            >
              <Link to="/pricing" onClick={onClose}>Ver planos</Link>
            </Button>
          </div>

          <button
            onClick={onClose}
            className="block w-full mt-4 text-xs text-muted-foreground hover:text-foreground transition-colors"
          >
            Continuar com acesso limitado
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
