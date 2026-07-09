import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sparkles, ChevronRight, CheckCircle2, Loader2 } from "lucide-react";
import { captureLead } from "@/lib/lead-capture.functions";
import { trackCta, trackFunnelStep } from "@/lib/analytics";
import { z } from "zod";

const emailSchema = z.string().trim().toLowerCase().email();

interface StartNowModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  source?: string;
}

export function StartNowModal({ open, onOpenChange, source = "start_now_modal" }: StartNowModalProps) {
  const navigate = useNavigate();
  const submit = useServerFn(captureLead);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const parsed = emailSchema.safeParse(email);
    if (!parsed.success) {
      setError("Digite um e-mail válido.");
      return;
    }
    setLoading(true);
    try {
      await submit({ data: { email: parsed.data, name: name.trim() || null, source } });
      trackCta("start_now_submit", { destination: "/diagnostico" });
      trackFunnelStep("diagnostic_started", { context: "geral", source: "start_now_modal" });
    } catch (err) {
      // Não bloqueia o usuário: seguimos para o diagnóstico mesmo se salvar falhar.
      console.warn("Lead capture failed, continuing to diagnóstico:", err);
    } finally {
      setLoading(false);
      onOpenChange(false);
      navigate({
        to: "/diagnostico",
        search: {
          name: name.trim() || undefined,
          email: parsed.data,
        },
      });
    }
  };

  const handleSkip = () => {
    trackCta("start_now_skip", { destination: "/diagnostico" });
    trackFunnelStep("diagnostic_started", { context: "geral", source: "start_now_modal_skip" });
    onOpenChange(false);
    navigate({ to: "/diagnostico" });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="mx-auto mb-2 inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-semibold">
            <Sparkles className="w-3.5 h-3.5" /> Começar agora
          </div>
          <DialogTitle className="text-center text-xl sm:text-2xl">
            Vamos descobrir seu nível em 5 minutos
          </DialogTitle>
          <DialogDescription className="text-center">
            Deixe seu e-mail pra receber seu plano personalizado. Vamos direto pro diagnóstico.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-2" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="start-now-name">Nome (opcional)</Label>
            <Input
              id="start-now-name"
              type="text"
              autoComplete="given-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={120}
              placeholder="Como podemos te chamar?"
              disabled={loading}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="start-now-email">Seu melhor e-mail</Label>
            <Input
              id="start-now-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              maxLength={255}
              placeholder="voce@email.com"
              disabled={loading}
              aria-invalid={!!error}
              aria-describedby={error ? "start-now-error" : undefined}
            />
            {error && (
              <p id="start-now-error" className="text-xs text-destructive">{error}</p>
            )}
          </div>

          <Button
            type="submit"
            size="lg"
            disabled={loading}
            className="w-full bg-gradient-cta shadow-glow h-12 text-base font-semibold"
          >
            {loading ? (
              <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Preparando…</>
            ) : (
              <>Iniciar meu diagnóstico <ChevronRight className="w-5 h-5 ml-1" /></>
            )}
          </Button>

          <button
            type="button"
            onClick={handleSkip}
            className="w-full text-xs text-muted-foreground hover:text-foreground underline underline-offset-2"
            disabled={loading}
          >
            Prefiro começar sem e-mail
          </button>

          <div className="flex items-center justify-center gap-4 pt-1 text-[11px] text-muted-foreground">
            <span className="flex items-center gap-1"><CheckCircle2 className="w-3 h-3 text-success" /> Sem spam</span>
            <span className="flex items-center gap-1"><CheckCircle2 className="w-3 h-3 text-success" /> 5 minutos</span>
            <span className="flex items-center gap-1"><CheckCircle2 className="w-3 h-3 text-success" /> Grátis</span>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
