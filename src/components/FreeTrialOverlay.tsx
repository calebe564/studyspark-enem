import { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "@tanstack/react-router";
import {
  Lock, Crown, Flame, AlertTriangle, Check, X, Sparkles,
  TrendingUp, ShieldCheck, Zap, ArrowRight, ArrowLeft,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useRoles } from "@/hooks/useRoles";
import { useSubscription } from "@/hooks/useSubscription";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DEFAULT_PLAN } from "@/lib/checkout-plans";
import { track } from "@/lib/analytics";

const FREE_TRIAL_DAYS = 3;

/** Rotas que NÃO devem ser bloqueadas (precisamos permitir conversão e auth). */
const ALLOWED_PATH_PREFIXES = [
  "/auth",
  "/checkout",
  "/pricing",
  "/premium",
  "/admin",        // admins não devem ser bloqueados pela trial
  "/admin_",
  "/aplicar-professor",
];

function isPathAllowed(pathname: string): boolean {
  if (pathname === "/") return true; // landing pública
  return ALLOWED_PATH_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + "/") || pathname.startsWith(p));
}

function daysSince(iso: string | null | undefined): number {
  if (!iso) return 0;
  const created = new Date(iso).getTime();
  if (!Number.isFinite(created)) return 0;
  return Math.floor((Date.now() - created) / (1000 * 60 * 60 * 24));
}

/**
 * Overlay global que bloqueia 100% da plataforma quando:
 * - usuário está autenticado
 * - NÃO possui assinatura ativa
 * - já passaram mais de 3 dias desde a criação da conta
 *
 * Sem botão de fechar. Única ação: atualizar plano.
 */
const STAFF_ROLES = ["teacher", "moderator", "admin", "super_admin"] as const;

export function FreeTrialOverlay() {
  const { user, loading: authLoading } = useAuth();
  const { isPremium, loading: subLoading } = useSubscription();
  const { roles, primary, hasAnyRole, loading: rolesLoading } = useRoles();
  const location = useLocation();

  // Regra baseada em PAPEL, não em assinatura:
  // qualquer usuário com papel operacional (professor/moderador/admin/super_admin)
  // é liberado independentemente do status da assinatura. Alunos (ou sem papel
  // atribuído) permanecem sujeitos à trial.
  const isStaff = hasAnyRole([...STAFF_ROLES]);

  const created = user?.created_at ?? null;
  const days = useMemo(() => daysSince(created), [created]);
  const daysLeft = Math.max(0, FREE_TRIAL_DAYS - days);
  const isExpired = !!user && days >= FREE_TRIAL_DAYS;
  const allowed = isPathAllowed(location.pathname);

  // Fail-safe: enquanto papéis/assinatura estão carregando, NÃO bloqueamos —
  // evita flash de paywall para staff durante navegação ou refresh.
  const shouldBlock =
    !authLoading &&
    !subLoading &&
    !rolesLoading &&
    !!user &&
    !isStaff &&
    !isPremium &&
    isExpired &&
    !allowed;

  // Travar scroll do body enquanto bloqueio estiver ativo.
  useEffect(() => {
    if (!shouldBlock) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [shouldBlock]);

  // Telemetria de visualização - inclui papel/rota para diagnosticar bloqueios
  // indevidos rapidamente via `funnel_events` (event=free_trial_expired_blocked).
  useEffect(() => {
    if (!shouldBlock) return;
    const payload = {
      from: location.pathname,
      days_used: days,
      user_id: user?.id ?? null,
      primary_role: primary ?? "none",
      roles: roles.join(",") || "none",
      is_premium: isPremium,
    };
    try {
      track("free_trial_expired_blocked", payload);
    } catch { /* noop */ }
    if (typeof console !== "undefined") {
      console.info("[FreeTrialOverlay] blocked", payload);
    }
  }, [shouldBlock, location.pathname, days, user?.id, primary, roles, isPremium]);

  // Anomalia: se algum dia o usuário for staff mas AINDA cair no ramo de
  // "quase bloqueio" (trial expirado + sem premium + rota não permitida),
  // registramos para investigar regressão do guard sem exibir o paywall.
  useEffect(() => {
    if (!user || authLoading || subLoading || rolesLoading) return;
    if (!isStaff) return;
    if (isPremium || !isExpired || allowed) return;
    const payload = {
      from: location.pathname,
      user_id: user.id,
      primary_role: primary ?? "none",
      roles: roles.join(",") || "none",
      days_used: days,
    };
    try {
      track("free_trial_expired_blocked", { ...payload, anomaly: "staff_reached_paywall_branch" });
    } catch { /* noop */ }
    if (typeof console !== "undefined") {
      console.warn("[FreeTrialOverlay] staff reached paywall branch (bypass ativo)", payload);
    }
  }, [user, authLoading, subLoading, rolesLoading, isStaff, isPremium, isExpired, allowed, location.pathname, primary, roles, days]);

  if (!shouldBlock) return null;

  const checkoutSearch = {
    plan: DEFAULT_PLAN,
    source: "free_trial_expired",
    from: location.pathname,
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="free-trial-paywall-title"
      className="fixed inset-0 z-[300] flex items-center justify-center overflow-y-auto bg-background/95 backdrop-blur-xl p-4 sm:p-6"
      // Bloqueio absoluto: intercepta clicks/keys que possam vazar para o app por baixo.
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        // Permitir Tab para navegação interna; bloquear Esc (não há "fechar").
        if (e.key === "Escape") e.preventDefault();
      }}
    >
      <div className="relative w-full max-w-3xl my-auto">
        {/* Glow decorativo */}
        <div aria-hidden className="pointer-events-none absolute -inset-1 rounded-3xl bg-gradient-to-br from-primary/40 via-fuchsia-500/30 to-amber-400/30 blur-2xl opacity-60" />

        <div className="relative rounded-3xl border border-primary/30 bg-card shadow-2xl overflow-hidden">
          {/* Topo: alerta de expiração */}
          <div className="bg-gradient-to-r from-destructive/20 via-orange-500/15 to-amber-500/20 border-b border-destructive/30 px-6 py-3 flex items-center gap-2 text-sm font-medium">
            <AlertTriangle className="w-4 h-4 text-destructive shrink-0" />
            <span className="text-destructive-foreground/90">
              Seus <strong>3 dias gratuitos</strong> acabaram. O acesso à plataforma foi bloqueado.
            </span>
          </div>

          <div className="p-6 sm:p-10">
            <div className="flex flex-col items-center text-center">
              <div className="relative">
                <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-primary to-fuchsia-500 flex items-center justify-center shadow-glow">
                  <Lock className="w-10 h-10 text-primary-foreground" />
                </div>
                <Crown className="absolute -top-2 -right-3 w-8 h-8 text-amber-400 drop-shadow-lg" />
              </div>

              <Badge variant="secondary" className="mt-5 gap-1.5">
                <Sparkles className="w-3.5 h-3.5" /> Acesso bloqueado
              </Badge>

              <h1
                id="free-trial-paywall-title"
                className="mt-4 text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight text-foreground"
              >
                Sua jornada parou aqui.
                <br className="hidden sm:block" />
                <span className="bg-gradient-to-r from-primary via-fuchsia-400 to-amber-400 bg-clip-text text-transparent">
                  Continue rumo à aprovação.
                </span>
              </h1>

              <p className="mt-4 max-w-xl text-base sm:text-lg text-muted-foreground">
                Para seguir estudando, acessar a IA, simulados, redação e seu plano personalizado,
                ative o <strong className="text-foreground">Premium</strong> agora.
              </p>
            </div>

            {/* Riscos: progresso e streak */}
            <div className="mt-8 grid sm:grid-cols-2 gap-3">
              <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 flex items-start gap-3">
                <TrendingUp className="w-5 h-5 text-destructive mt-0.5 shrink-0" />
                <div>
                  <div className="font-semibold text-foreground">Seu progresso em risco</div>
                  <p className="text-sm text-muted-foreground">
                    XP, missões e trilhas ficam pausados até o desbloqueio.
                  </p>
                </div>
              </div>
              <div className="rounded-xl border border-orange-500/30 bg-orange-500/5 p-4 flex items-start gap-3">
                <Flame className="w-5 h-5 text-orange-400 mt-0.5 shrink-0" />
                <div>
                  <div className="font-semibold text-foreground">Streak em risco</div>
                  <p className="text-sm text-muted-foreground">
                    Você pode perder sua sequência diária a qualquer momento.
                  </p>
                </div>
              </div>
            </div>

            {/* Comparação de planos */}
            <div className="mt-8 grid md:grid-cols-2 gap-4">
              <div className="rounded-2xl border border-border bg-muted/30 p-5 opacity-80">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs uppercase tracking-wider text-muted-foreground">Plano atual</div>
                    <div className="text-xl font-bold text-foreground">Free (expirado)</div>
                  </div>
                  <Badge variant="outline" className="border-destructive/40 text-destructive">Bloqueado</Badge>
                </div>
                <ul className="mt-4 space-y-2 text-sm">
                  {[
                    "Acesso à plataforma",
                    "IA tutora",
                    "Simulados",
                    "Correção de redação",
                    "Trilhas personalizadas",
                  ].map((t) => (
                    <li key={t} className="flex items-center gap-2 text-muted-foreground line-through">
                      <X className="w-4 h-4 text-destructive shrink-0" /> {t}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="relative rounded-2xl border-2 border-primary bg-gradient-to-br from-primary/10 via-fuchsia-500/5 to-amber-500/10 p-5 shadow-glow">
                <div className="absolute -top-3 left-5">
                  <Badge className="bg-gradient-to-r from-primary to-fuchsia-500 text-primary-foreground border-0 gap-1">
                    <Crown className="w-3 h-3" /> Recomendado
                  </Badge>
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs uppercase tracking-wider text-primary">Premium</div>
                    <div className="text-xl font-bold text-foreground">Acesso total</div>
                  </div>
                  <ShieldCheck className="w-6 h-6 text-primary" />
                </div>
                <ul className="mt-4 space-y-2 text-sm">
                  {[
                    "Plataforma 100% liberada",
                    "IA tutora 24h + visão",
                    "Simulados ENEM ilimitados",
                    "Correção de redação com nota",
                    "Plano personalizado + lives",
                  ].map((t) => (
                    <li key={t} className="flex items-center gap-2 text-foreground">
                      <Check className="w-4 h-4 text-primary shrink-0" /> {t}
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* CTA gigante */}
            <div className="mt-8 flex flex-col items-center gap-3">
              <Button
                asChild
                size="lg"
                className="w-full sm:w-auto h-14 px-10 text-base sm:text-lg font-bold bg-gradient-to-r from-primary via-fuchsia-500 to-amber-500 text-primary-foreground hover:opacity-95 shadow-glow"
                onClick={() => {
                  try {
                    track("free_trial_upgrade_clicked", {
                      from: location.pathname,
                      days_used: days,
                    });
                  } catch { /* noop */ }
                }}
              >
                <Link to="/checkout" search={checkoutSearch}>
                  <Zap className="w-5 h-5 mr-2" />
                  Atualizar plano agora
                  <ArrowRight className="w-5 h-5 ml-2" />
                </Link>
              </Button>
              <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5" />
                Garantia de 7 dias · Cancele quando quiser
              </p>
              {daysLeft === 0 && (
                <p className="text-xs text-destructive font-medium">
                  Trial expirado há {Math.max(0, days - FREE_TRIAL_DAYS)} dia(s)
                </p>
              )}

              <Button
                variant="ghost"
                size="sm"
                className="mt-1 text-muted-foreground hover:text-foreground"
                onClick={() => {
                  try {
                    track("free_trial_back_to_landing", { from: location.pathname });
                  } catch { /* noop */ }
                  // Navegação imperativa com recarga total: garante saída do
                  // estado bloqueado mesmo se o overlay interceptar o clique.
                  window.location.href = "/?home=1";
                }}
              >
                <ArrowLeft className="w-4 h-4 mr-1.5" />
                Voltar para a landing page
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
