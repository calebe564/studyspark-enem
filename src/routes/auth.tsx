import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Footer } from "@/components/Footer";
import { Sparkles, Target, LineChart, PenLine, Mail, Lock, Eye, EyeOff } from "lucide-react";
import { Logo, ProvazIcon } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { toast } from "sonner";
import { TurnstileWidget, type TurnstileStatus } from "@/components/TurnstileWidget";
import { useServerFn } from "@tanstack/react-start";
import { verifyTurnstileToken } from "@/lib/turnstile.functions";
import { getMyRoles } from "@/lib/roles.functions";
import { defaultDashboardFor } from "@/lib/roles";
import { claimReferral } from "@/lib/referrals.functions";
import { getPendingInvite, clearPendingInvite, getDeviceHash } from "@/lib/referral-storage";
import { PasskeySignInButton } from "@/components/PasskeySignInButton";

async function resolvePostLoginDestination(
  fetchRoles: () => Promise<{ primary: import("@/lib/roles").AppRole | null }>,
  fallback?: string,
): Promise<string> {
  if (fallback) return fallback;
  try {
    const res = await fetchRoles();
    return defaultDashboardFor(res.primary);
  } catch {
    return "/dashboard";
  }
}

export const Route = createFileRoute("/auth")({
  validateSearch: (
    search: Record<string, unknown>,
  ): { redirect?: string; email?: string; name?: string } => ({
    redirect: typeof search.redirect === "string" ? search.redirect : undefined,
    email: typeof search.email === "string" ? search.email : undefined,
    name: typeof search.name === "string" ? search.name : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Entrar - PROVAZ" },
      {
        name: "description",
        content:
          "Acesse sua conta PROVAZ para retomar o plano de estudos, os simulados e o acompanhamento de evolução no ENEM.",
      },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: AuthPage,
});

function isSafeRedirect(url: string | undefined): url is string {
  if (!url) return false;
  // Only allow same-origin paths starting with a single "/"
  if (!url.startsWith("/") || url.startsWith("//")) return false;
  try {
    const parsed = new URL(url, window.location.origin);
    return parsed.origin === window.location.origin;
  } catch {
    return false;
  }
}

// Palavras que giram no headline do painel de marca — cada uma nomeia um
// jeito real de estudar que a plataforma entrega (não é decoração solta).
const ROTATING_WORDS = ["estratégico", "constante", "leve", "focado", "seu"];

function RotatingWord() {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    const id = setInterval(() => {
      setIndex((i) => (i + 1) % ROTATING_WORDS.length);
    }, 2200);
    return () => clearInterval(id);
  }, []);
  return (
    <span className="relative inline-flex h-[1.15em] w-[7ch] sm:w-[8ch] align-bottom overflow-hidden">
      <AnimatePresence mode="wait">
        <motion.span
          key={ROTATING_WORDS[index]}
          initial={{ y: 28, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -28, opacity: 0 }}
          transition={{ type: "spring", stiffness: 300, damping: 28 }}
          className="absolute left-0 whitespace-nowrap text-accent"
        >
          {ROTATING_WORDS[index]}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

const HERO_POINTS = [
  { icon: Target, text: "Plano de estudo a partir do seu diagnóstico" },
  { icon: LineChart, text: "Evolução por área do ENEM, em tempo real" },
  { icon: PenLine, text: "Simulados e redação num só lugar" },
];

function BrandPanel() {
  return (
    <div className="relative hidden lg:flex flex-col justify-between overflow-hidden bg-gradient-brand px-10 py-12 text-white">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-24 -right-24 h-96 w-96 rounded-full bg-white/10 blur-3xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute bottom-0 left-0 h-72 w-72 -translate-x-1/3 translate-y-1/3 rounded-full bg-black/10 blur-3xl"
      />

      <Link to="/" className="relative z-10 inline-flex w-fit">
        <ProvazIcon size={44} />
      </Link>

      <div className="relative z-10 max-w-md">
        <h1 className="font-display text-4xl xl:text-[2.75rem] font-bold leading-[1.1] tracking-tight">
          Estude de um jeito
          <br />
          mais <RotatingWord />.
        </h1>
        <p className="mt-5 text-white/80 text-[15px] leading-relaxed">
          A PROVAZ monta seu plano a partir de um diagnóstico real e te mostra exatamente onde focar
          até o dia da prova.
        </p>

        <ul className="mt-8 space-y-3.5">
          {HERO_POINTS.map(({ icon: Icon, text }) => (
            <li key={text} className="flex items-center gap-3 text-sm text-white/90">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/15">
                <Icon className="h-4 w-4" />
              </span>
              {text}
            </li>
          ))}
        </ul>
      </div>

      <p className="relative z-10 text-xs text-white/50">
        PROVAZ - Estude com estratégia. Evolua. Passe. (ENEM)
      </p>
    </div>
  );
}

function AuthPage() {
  const navigate = useNavigate();
  const { redirect: redirectTo, email: prefEmail, name: prefName } = Route.useSearch();
  const safeRedirect =
    typeof window !== "undefined" && isSafeRedirect(redirectTo) ? redirectTo : undefined;
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [captchaStatus, setCaptchaStatus] = useState<TurnstileStatus>("loading");
  const verifyCaptcha = useServerFn(verifyTurnstileToken);
  const fetchMyRoles = useServerFn(getMyRoles);
  const claimInvite = useServerFn(claimReferral);
  const onCaptchaToken = useCallback((t: string | null) => setCaptchaToken(t), []);
  const onCaptchaStatus = useCallback((s: TurnstileStatus) => setCaptchaStatus(s), []);
  const captchaReady = captchaStatus === "verified" && !!captchaToken;
  // O captcha NUNCA bloqueia o formulário: se o desafio não resolveu (rede,
  // bloqueador, domínio não autorizado, script lento), o cadastro/login segue.
  // Quando existe token, ele é revalidado no servidor antes de autenticar.

  // Pré-preenche e-mail/nome vindos do modal de captura de lead.
  useEffect(() => {
    if (prefEmail) setEmail(prefEmail);
    if (prefName) setName(prefName);
  }, [prefEmail, prefName]);

  // Sessão já ativa (inclusive logo após retorno do OAuth) → vai direto pro painel.
  useEffect(() => {
    let cancelled = false;
    const go = async () => {
      const dest = await resolvePostLoginDestination(fetchMyRoles, safeRedirect);
      if (!cancelled) navigate({ to: dest as never, replace: true });
    };
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) void go();
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (session && (event === "SIGNED_IN" || event === "INITIAL_SESSION")) void go();
    });
    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
    };
  }, [navigate, safeRedirect, fetchMyRoles]);

  const tryClaimInvite = async () => {
    const code = getPendingInvite();
    if (!code) return;
    try {
      const r = await claimInvite({ data: { code, device_hash: getDeviceHash() } });
      if (r?.ok) {
        clearPendingInvite();
        toast.success("Convite ativado! +100 XP creditados ao seu padrinho 🎉");
      }
    } catch {
      /* silencioso */
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (captchaReady) {
        try {
          const v = await verifyCaptcha({
            data: {
              token: captchaToken!,
              context: mode === "signup" ? "auth_signup" : "auth_signin",
              email: email || undefined,
            },
          });
          if (!v.success) {
            // Token inválido/expirado não pode travar o usuário: descarta e segue.
            setCaptchaToken(null);
          }
        } catch {
          setCaptchaToken(null);
        }
      }

      if (mode === "signup") {
        const { data: signUpData, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth?redirect=/dashboard`,
            data: { display_name: name || email.split("@")[0] },
          },
        });
        if (error) throw error;
        // Se sessão já está ativa (email auto-confirmado), reivindica indicação
        if (signUpData.session) {
          await tryClaimInvite();
        }
        toast.success("Conta criada! Verifique seu e-mail.");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        await tryClaimInvite();
        toast.success("Bem-vindo de volta!");
        const dest = await resolvePostLoginDestination(fetchMyRoles, safeRedirect);
        navigate({ to: dest as never, replace: true });
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao autenticar");
    } finally {
      setLoading(false);
    }
  };

  const google = async () => {
    // Sempre volta para /auth (rota pública), que hidrata a sessão e então
    // encaminha para o painel correto - nunca para a landing.
    const redirectUri = `${window.location.origin}/auth?redirect=${encodeURIComponent(
      safeRedirect ?? "/dashboard",
    )}`;

    const r = await lovable.auth.signInWithOAuth("google", { redirect_uri: redirectUri });
    if (r.error) toast.error("Erro com Google");
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2">
      <BrandPanel />

      <div className="flex flex-col min-h-screen">
        {/* Cabeçalho enxuto: sem a navbar de marketing inteira, só o essencial
            para orientar quem chegou aqui (voltar pra home, trocar tema). */}
        <header className="flex items-center justify-between px-4 sm:px-6 py-4 lg:hidden">
          <Logo iconSize={32} />
          <ThemeToggle />
        </header>
        <div className="hidden lg:flex justify-end px-6 py-4">
          <ThemeToggle />
        </div>

        <main id="main-content" className="flex-1 flex items-center">
          <section className="w-full max-w-md mx-auto px-4 py-6 sm:py-10">
            <Card className="p-5 sm:p-8">
              <h2 className="text-2xl font-bold text-center mb-1">
                {mode === "signin" ? "Entrar" : "Criar conta"}
              </h2>
              <p className="text-sm text-muted-foreground text-center mb-6">
                Salve seu plano e progresso no seu perfil ✨
              </p>

              <Button onClick={google} variant="outline" className="w-full mb-4 h-11">
                <svg className="w-5 h-5 mr-2" viewBox="0 0 24 24">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  />
                </svg>
                Continuar com Google
              </Button>

              {mode === "signin" && (
                <div className="mb-3">
                  <PasskeySignInButton
                    email={email}
                    onSuccess={async () => {
                      await tryClaimInvite();
                      const dest = await resolvePostLoginDestination(fetchMyRoles, safeRedirect);
                      navigate({ to: dest as never, replace: true });
                    }}
                  />
                </div>
              )}

              <div className="relative my-4">
                <div className="absolute inset-0 flex items-center">
                  <span className="w-full border-t" />
                </div>
                <span className="relative bg-card px-2 text-xs text-muted-foreground mx-auto block w-fit">
                  ou
                </span>
              </div>

              <form onSubmit={submit} className="space-y-4">
                {mode === "signup" && (
                  <div className="space-y-2">
                    <Label htmlFor="name">Nome</Label>
                    <Input
                      id="name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                    />
                  </div>
                )}
                <div className="space-y-2">
                  <Label htmlFor="email">E-mail</Label>
                  <div className="relative">
                    <Input
                      id="email"
                      type="email"
                      placeholder="voce@gmail.com"
                      className="pl-9"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                    />
                    <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="password">Senha</Label>
                    {mode === "signin" && (
                      <button
                        type="button"
                        onClick={async () => {
                          if (!email) {
                            toast.error("Digite seu e-mail acima para receber o link.");
                            return;
                          }
                          const { error } = await supabase.auth.resetPasswordForEmail(email, {
                            redirectTo: `${window.location.origin}/reset-password`,
                          });
                          if (error) toast.error(error.message);
                          else toast.success("Enviamos um link de recuperação para seu e-mail.");
                        }}
                        className="text-xs font-medium text-primary hover:underline"
                      >
                        Esqueceu a senha?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      minLength={6}
                      className="pl-9 pr-10"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                    />
                    <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
                <div className="pt-1">
                  <TurnstileWidget onToken={onCaptchaToken} onStatusChange={onCaptchaStatus} />
                </div>
                <Button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-gradient-cta shadow-glow h-11"
                >
                  <Sparkles className="w-4 h-4 mr-2" />
                  {loading ? "Carregando..." : mode === "signin" ? "Entrar" : "Criar conta grátis"}
                </Button>
              </form>

              <button
                type="button"
                onClick={() => setMode(mode === "signin" ? "signup" : "signin")}
                className="text-sm text-center w-full mt-4 text-muted-foreground hover:text-primary"
              >
                {mode === "signin" ? "Ainda não tem conta? Criar conta" : "Já tem conta? Entrar"}
              </button>

              {/* CTA Professor + Escola */}
              <div className="mt-5 pt-5 border-t border-border/40 space-y-3">
                <div>
                  <p className="text-xs text-muted-foreground text-center mb-2">
                    Você é educador e quer fazer parte da nossa equipe?
                  </p>
                  <Button
                    variant="outline"
                    className="w-full h-11 border-[#c9a96e]/40 text-[#c9a96e] hover:bg-[#c9a96e]/10 hover:text-[#c9a96e]"
                    asChild
                  >
                    <Link to="/cadastro-professor">Seja Professor</Link>
                  </Button>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground text-center mb-2">
                    Você representa uma escola?
                  </p>
                  <Button variant="outline" className="w-full h-11" asChild>
                    <Link to="/sou-escola">Sou escola</Link>
                  </Button>
                </div>
              </div>
            </Card>
            <p className="text-xs text-muted-foreground text-center mt-4">
              Ao criar uma conta, você concorda com os{" "}
              <Link to="/termos" className="text-primary underline">
                Termos de Uso
              </Link>{" "}
              e{" "}
              <Link to="/privacidade" className="text-primary underline">
                Política de Privacidade
              </Link>{" "}
              da PROVAZ.
            </p>
            <p className="text-xs text-muted-foreground text-center mt-2">
              Quer só testar?{" "}
              <Link to="/diagnostico" className="text-primary underline">
                Fazer diagnóstico sem login
              </Link>
            </p>
          </section>
        </main>
        <div className="lg:hidden">
          <Footer />
        </div>
      </div>
    </div>
  );
}
