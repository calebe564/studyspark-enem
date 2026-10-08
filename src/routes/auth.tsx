import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Footer } from "@/components/Footer";
import { Eye, EyeOff } from "lucide-react";
import { Logo } from "@/components/Logo";
import authIllustration from "@/assets/auth-illustration.png";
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
import { sendWelcomeEmail } from "@/lib/email.functions";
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

// Painel esquerdo: ilustração isométrica do Zuri, no estilo da referência
// (Brilliant) — página clara, arte centralizada, sem texto de marketing.
function IllustrationPanel() {
  return (
    <div className="relative hidden lg:flex items-center justify-center px-10">
      <img
        src={authIllustration}
        alt="Zuri, mascote da PROVAZ, sentado sobre uma plataforma flutuante"
        width={1024}
        height={1024}
        className="w-full max-w-md xl:max-w-lg h-auto select-none"
        draggable={false}
      />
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
  const sendWelcome = useServerFn(sendWelcomeEmail);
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
          // Boas-vindas por e-mail (melhor esforço; idempotente no servidor)
          sendWelcome({ data: {} }).catch((e) =>
            console.warn("[auth] welcome email falhou", e),
          );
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
    <div className="relative min-h-screen grid lg:grid-cols-2">
      <Link
        to="/"
        aria-label="Voltar para a página inicial"
        className="absolute left-6 top-5 z-10 hidden lg:inline-flex"
      >
        <Logo iconSize={36} />
      </Link>

      <IllustrationPanel />

      <div className="flex flex-col min-h-screen">
        <header className="flex items-center justify-between px-4 sm:px-6 py-4">
          <span className="lg:hidden">
            <Logo iconSize={32} />
          </span>
          <span className="hidden lg:block" aria-hidden />
          <ThemeToggle />
        </header>

        <main id="main-content">
          <div className="flex-1 flex items-center justify-center">
            <section className="w-full max-w-sm px-4 py-6 sm:py-10">
              <h1 className="text-2xl sm:text-[1.75rem] font-bold text-center leading-snug tracking-tight">
                {mode === "signin"
                  ? "Entre para continuar seu plano de estudos"
                  : "Crie uma conta grátis e descubra seu plano personalizado"}
              </h1>

              {/* Botões sociais em pílula (estilo da referência) */}
              <div
                className={`mt-8 grid gap-3 ${mode === "signin" ? "grid-cols-2" : "grid-cols-1"}`}
              >
                <Button
                  type="button"
                  onClick={google}
                  variant="outline"
                  aria-label="Continuar com Google"
                  className="h-12 rounded-full"
                >
                  <svg className="w-5 h-5" viewBox="0 0 24 24">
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
                </Button>
                {mode === "signin" && (
                  <PasskeySignInButton
                    iconOnly
                    email={email}
                    onSuccess={async () => {
                      await tryClaimInvite();
                      const dest = await resolvePostLoginDestination(fetchMyRoles, safeRedirect);
                      navigate({ to: dest as never, replace: true });
                    }}
                  />
                )}
              </div>

              <div className="relative my-6 flex items-center">
                <span className="flex-1 border-t border-border" />
                <span className="px-3 text-[11px] tracking-widest text-muted-foreground">OU</span>
                <span className="flex-1 border-t border-border" />
              </div>

              <form onSubmit={submit} className="space-y-3">
                {mode === "signup" && (
                  <div>
                    <Label htmlFor="name" className="sr-only">
                      Nome
                    </Label>
                    <Input
                      id="name"
                      placeholder="Nome"
                      className="h-12 rounded-xl"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                    />
                  </div>
                )}
                <div>
                  <Label htmlFor="email" className="sr-only">
                    E-mail
                  </Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="voce@gmail.com"
                    className="h-12 rounded-xl"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
                <div className="relative">
                  <Label htmlFor="password" className="sr-only">
                    Senha
                  </Label>
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="Senha"
                    minLength={6}
                    className="h-12 rounded-xl pr-11"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {mode === "signin" && (
                  <div className="text-right">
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
                  </div>
                )}
                <div className="pt-1">
                  <TurnstileWidget onToken={onCaptchaToken} onStatusChange={onCaptchaStatus} />
                </div>
                <Button
                  type="submit"
                  disabled={loading}
                  className="w-full h-12 rounded-full bg-foreground text-background hover:bg-foreground/90 text-[15px] font-semibold"
                >
                  {loading ? "Carregando..." : mode === "signin" ? "Entrar" : "Criar conta grátis"}
                </Button>
              </form>

              <p className="mt-4 text-xs text-muted-foreground text-center leading-relaxed">
                Ao clicar acima, você concorda com os{" "}
                <Link to="/termos" className="underline hover:text-primary">
                  Termos de Uso
                </Link>{" "}
                e a{" "}
                <Link to="/privacidade" className="underline hover:text-primary">
                  Política de Privacidade
                </Link>{" "}
                da PROVAZ.
              </p>

              <p className="mt-10 text-sm text-center text-muted-foreground">
                {mode === "signin" ? "Novo por aqui?" : "Já tem conta?"}{" "}
                <button
                  type="button"
                  onClick={() => setMode(mode === "signin" ? "signup" : "signin")}
                  className="text-foreground font-medium underline underline-offset-4 hover:text-primary"
                >
                  {mode === "signin" ? "Criar conta" : "Entrar"}
                </button>
              </p>

              <p className="mt-8 text-xs text-center text-muted-foreground">
                <Link
                  to="/cadastro-professor"
                  className="underline underline-offset-4 hover:text-primary"
                >
                  É professor?
                </Link>
                <span className="mx-2">·</span>
                <Link to="/sou-escola" className="underline underline-offset-4 hover:text-primary">
                  Representa uma escola?
                </Link>
                <span className="mx-2">·</span>
                <Link to="/diagnostico" className="underline underline-offset-4 hover:text-primary">
                  Testar sem login
                </Link>
              </p>
            </section>
          </div>
        </main>

        <div className="lg:hidden">
          <Footer />
        </div>
      </div>
    </div>
  );
}
