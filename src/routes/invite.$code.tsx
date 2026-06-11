import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { getReferrerByCode } from "@/lib/referrals.functions";
import { setPendingInvite } from "@/lib/referral-storage";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Sparkles, Gift, Users, Crown, ArrowRight, CheckCircle2 } from "lucide-react";
import { NortaIcon } from "@/components/Logo";

export const Route = createFileRoute("/invite/$code")({
  component: InvitePage,
  head: ({ params }) => ({
    meta: [
      { title: `Você foi convidado — Norta Academy` },
      { name: "description", content: `Use o convite ${params.code} e ganhe bônus exclusivos para estudar pro ENEM.` },
      { property: "og:title", content: "Você foi convidado para o Norta Academy" },
      { property: "og:description", content: "Plano de estudos com IA + recompensas exclusivas. Ative seu bônus agora." },
    ],
  }),
});

function InvitePage() {
  const { code } = Route.useParams();
  const navigate = useNavigate();
  const lookup = useServerFn(getReferrerByCode);
  const [referrer, setReferrer] = useState<{ display_name: string; total_converted: number; avatar_url: string | null } | null | "loading">("loading");

  useEffect(() => {
    setPendingInvite(code);
    lookup({ data: { code } })
      .then((r) => setReferrer(r as typeof referrer))
      .catch(() => setReferrer(null));
  }, [code, lookup]);

  const goAuth = () => navigate({ to: "/auth", search: { redirect: "/indicacoes" } as never });

  return (
    <div className="min-h-screen relative overflow-hidden bg-background flex flex-col items-center justify-center px-4 py-12">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_oklch(0.7_0.2_300/0.25),_transparent_60%)]" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_bottom,_oklch(0.75_0.18_60/0.18),_transparent_60%)]" />

      <Card className="relative w-full max-w-md p-7 bg-card/95 backdrop-blur border-primary/30 shadow-2xl">
        <div className="flex flex-col items-center text-center">
          <div className="relative mb-4">
            <div className="absolute inset-0 bg-gradient-to-br from-fuchsia-500 to-purple-600 blur-2xl opacity-50 rounded-full" />
            <div className="relative w-20 h-20 rounded-2xl bg-gradient-to-br from-fuchsia-500 via-purple-500 to-cyan-500 flex items-center justify-center shadow-glow animate-pulse">
              <Gift className="w-10 h-10 text-white" />
            </div>
          </div>

          <Badge className="bg-gradient-to-r from-fuchsia-500 to-purple-600 text-white border-0 mb-3">
            <Sparkles className="w-3 h-3 mr-1" /> Convite exclusivo
          </Badge>

          <h1 className="font-display text-2xl font-bold leading-tight">
            {referrer === "loading" && <>Carregando convite…</>}
            {referrer === null && <>Convite ativo</>}
            {referrer && referrer !== "loading" && (
              <>
                <span className="text-primary">{referrer.display_name}</span> te convidou para o Norta Academy
              </>
            )}
          </h1>

          <p className="text-muted-foreground text-sm mt-2">
            Ative seu bônus de boas-vindas e comece a estudar pro ENEM com plano IA, simulados e recompensas.
          </p>

          <div className="w-full grid grid-cols-3 gap-2 my-5">
            <Perk icon={Sparkles} label="+200 XP" />
            <Perk icon={Crown} label="3 dias Premium" />
            <Perk icon={Gift} label="Caixa rara" />
          </div>

          <Button size="lg" onClick={goAuth} className="w-full bg-gradient-cta shadow-glow h-12 text-base">
            Ativar meu convite <ArrowRight className="w-4 h-4 ml-2" />
          </Button>

          <div className="flex items-center gap-2 mt-4 text-xs text-muted-foreground">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
            Convite válido por 30 dias
          </div>

          {referrer && referrer !== "loading" && referrer.total_converted > 0 && (
            <div className="mt-4 flex items-center gap-2 px-3 py-1.5 rounded-full bg-muted/60 text-xs text-muted-foreground">
              <Users className="w-3.5 h-3.5" /> {referrer.display_name} já indicou {referrer.total_converted} pessoas
            </div>
          )}
        </div>
      </Card>

      <div className="mt-6 flex items-center gap-2 text-muted-foreground text-xs">
        <NortaIcon size={20} /> Norta Academy · Direção para a Aprovação
      </div>
    </div>
  );
}

function Perk({ icon: Icon, label }: { icon: React.ComponentType<{ className?: string }>; label: string }) {
  return (
    <div className="flex flex-col items-center gap-1 p-3 rounded-xl bg-gradient-to-br from-muted/60 to-muted/20 border border-border/60">
      <Icon className="w-4 h-4 text-primary" />
      <span className="text-[11px] font-semibold">{label}</span>
    </div>
  );
}
