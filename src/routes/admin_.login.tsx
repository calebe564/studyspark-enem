import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { logAdminAccess } from "@/hooks/useAdmin";
import { verifyTurnstileToken } from "@/lib/turnstile.functions";
import { TurnstileWidget, type TurnstileStatus } from "@/components/TurnstileWidget";
import { ShieldCheck, Mail, Lock, Eye, EyeOff, ArrowRight, AlertCircle, KeyRound, Sparkles } from "lucide-react";

export const Route = createFileRoute("/admin_/login")({
  component: AdminLogin,
  head: () => ({
    meta: [
      { title: "Acesso administrativo · Norta Academy" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
});

const LOCK_KEY = "bomestudo:admin:lockout";
const MAX_ATTEMPTS = 5;
const LOCK_MS = 5 * 60 * 1000; // 5 min

interface Lockout { attempts: number; until?: number }

function getLockout(): Lockout {
  try {
    const raw = localStorage.getItem(LOCK_KEY);
    return raw ? JSON.parse(raw) : { attempts: 0 };
  } catch { return { attempts: 0 }; }
}
function setLockout(l: Lockout) { localStorage.setItem(LOCK_KEY, JSON.stringify(l)); }

function AdminLogin() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [mode, setMode] = useState<"login" | "reset">("login");
  const [lock, setLock] = useState<Lockout>({ attempts: 0 });
  const [now, setNow] = useState(Date.now());

  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [captchaStatus, setCaptchaStatus] = useState<TurnstileStatus>("loading");
  const verifyCaptcha = useServerFn(verifyTurnstileToken);
  const handleToken = useCallback((t: string | null) => setCaptchaToken(t), []);
  const handleStatus = useCallback((s: TurnstileStatus) => setCaptchaStatus(s), []);

  // Modo degradado: se o captcha não está configurado ou está inalcançável,
  // não bloqueamos o login — caso contrário o admin ficaria fora do sistema.
  const captchaDegraded =
    captchaStatus === "unconfigured" || captchaStatus === "unreachable";
  const captchaReady = captchaStatus === "verified" && !!captchaToken;
  const canSubmit = captchaReady || captchaDegraded;

  useEffect(() => { setLock(getLockout()); }, []);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const locked = !!lock.until && lock.until > now;
  const remaining = locked ? Math.ceil((lock.until! - now) / 1000) : 0;

  function resetCaptcha() {
    setCaptchaToken(null);
    if (typeof window !== "undefined" && window.turnstile) {
      try { window.turnstile.reset(); } catch { /* noop */ }
    }
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    if (locked) return;

    if (!canSubmit) {
      setErr(
        captchaStatus === "loading"
          ? "Aguarde a verificação anti-bot carregar."
          : "Conclua o desafio anti-bot antes de continuar.",
      );
      return;
    }

    setLoading(true);

    // Só chama o servidor quando temos um token real. No modo degradado o
    // servidor já registra a tentativa via fluxos de auth, e mantemos o
    // bloqueio de 5 tentativas + lockout local como defesa em profundidade.
    if (captchaReady) {
      const captchaResult = await verifyCaptcha({
        data: { token: captchaToken!, context: "admin_login", email: email || undefined },
      });
      if (!captchaResult.success) {
        setLoading(false);
        resetCaptcha();
        setErr("Falha na verificação anti-bot. Tente novamente.");
        return;
      }
    }

    if (mode === "reset") {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      setLoading(false);
      resetCaptcha();
      if (error) { setErr(error.message); return; }
      setErr("Se o email existir, enviamos instruções de recuperação.");
      return;
    }

    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);

    if (error || !data.user) {
      const next = { attempts: lock.attempts + 1, until: lock.attempts + 1 >= MAX_ATTEMPTS ? Date.now() + LOCK_MS : undefined };
      setLockout(next); setLock(next);
      await logAdminAccess("admin_login_failed", "fail", { email, attempt: next.attempts });
      resetCaptcha();
      setErr(error?.message ?? "Credenciais inválidas.");
      return;
    }

    // Verifica papel admin
    const { data: roleRow } = await supabase
      .from("user_roles").select("role")
      .eq("user_id", data.user.id).eq("role", "admin").maybeSingle();

    if (!roleRow) {
      await supabase.auth.signOut();
      await logAdminAccess("admin_login_denied", "fail", { email });
      resetCaptcha();
      setErr("Esta conta não possui permissão administrativa.");
      return;
    }

    setLockout({ attempts: 0 });
    await logAdminAccess("admin_login_success", "success", { email });
    navigate({ to: "/admin" });
  }

  return (
    <div className="min-h-screen bg-[#05060D] text-white relative overflow-hidden flex">
      {/* Animated background */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute -top-40 -left-40 w-[600px] h-[600px] rounded-full bg-fuchsia-600/20 blur-[120px] animate-pulse" />
        <div className="absolute -bottom-40 -right-40 w-[600px] h-[600px] rounded-full bg-cyan-500/20 blur-[120px] animate-pulse [animation-delay:1.5s]" />
        <div className="absolute inset-0 opacity-[0.04] [background-image:linear-gradient(rgba(255,255,255,0.5)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.5)_1px,transparent_1px)] [background-size:48px_48px]" />
      </div>

      {/* Left brand panel */}
      <div className="hidden lg:flex flex-1 relative items-center justify-center p-16">
        <div className="relative max-w-md">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/[0.04] border border-white/10 text-[10px] tracking-[0.25em] font-bold mb-8">
            <Sparkles className="w-3 h-3 text-fuchsia-400" /> ADMIN CONSOLE · v1.0
          </div>
          <h1 className="font-display text-5xl font-black leading-[0.95] tracking-tight mb-6">
            A casa de quem<br/>
            <span className="bg-gradient-to-r from-fuchsia-400 via-violet-400 to-cyan-400 bg-clip-text text-transparent">comanda a aprovação.</span>
          </h1>
          <p className="text-white/50 text-base leading-relaxed mb-10">
            Console administrativo do Norta Academy. Controle total da plataforma — usuários, financeiro, conteúdo, IA, simulados e comunidade em um único lugar.
          </p>
          <div className="grid grid-cols-2 gap-3">
            {[
              { k: "82.4k", l: "Usuários ativos" },
              { k: "9.2k", l: "Aprovados em 2025" },
              { k: "AES-256", l: "Criptografia" },
              { k: "99.97%", l: "Uptime SLA" },
            ].map((x) => (
              <div key={x.l} className="rounded-xl bg-white/[0.03] border border-white/5 p-4">
                <div className="font-display text-2xl font-black">{x.k}</div>
                <div className="text-[11px] text-white/40 mt-0.5">{x.l}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right login panel */}
      <div className="relative w-full lg:w-[480px] flex items-center justify-center p-6 lg:p-12">
        <div className="w-full max-w-sm">
          <div className="lg:hidden mb-8 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-fuchsia-500 to-cyan-400 grid place-items-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="font-display font-bold">Norta Academy · Admin</div>
          </div>

          <div className="rounded-2xl bg-gradient-to-b from-white/[0.05] to-white/[0.02] border border-white/10 p-7 backdrop-blur-xl shadow-[0_24px_60px_-20px_rgba(168,85,247,0.4)]">
            <div className="mb-7">
              <div className="inline-flex items-center gap-2 text-[10px] tracking-[0.25em] font-bold text-fuchsia-400 mb-3">
                <span className="w-1 h-1 rounded-full bg-fuchsia-400 animate-pulse" />
                ACESSO RESTRITO
              </div>
              <h2 className="font-display text-2xl font-black">
                {mode === "login" ? "Entrar no Console" : "Recuperar acesso"}
              </h2>
              <p className="text-xs text-white/40 mt-1.5">
                {mode === "login"
                  ? "Use suas credenciais administrativas. Sessão protegida com JWT e bloqueio automático após 5 tentativas."
                  : "Enviaremos um link seguro para o email cadastrado."}
              </p>
            </div>

            <form onSubmit={onSubmit} className="space-y-4">
              <Field icon={Mail} label="Email administrativo">
                <input
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@bomestudo.com"
                  className="w-full bg-transparent outline-none text-sm placeholder:text-white/25"
                />
              </Field>

              {mode === "login" && (
                <Field icon={Lock} label="Senha">
                  <input
                    type={showPwd ? "text" : "password"}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full bg-transparent outline-none text-sm placeholder:text-white/25"
                  />
                  <button type="button" onClick={() => setShowPwd((s) => !s)} className="text-white/40 hover:text-white">
                    {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </Field>
              )}

              {err && (
                <div className="flex items-start gap-2 text-xs px-3 py-2.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-200">
                  <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                  <span>{err}</span>
                </div>
              )}

              {locked && (
                <div className="flex items-center gap-2 text-xs px-3 py-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-200">
                  <KeyRound className="w-3.5 h-3.5" />
                  Conta temporariamente bloqueada. Tente novamente em {Math.floor(remaining / 60)}m {remaining % 60}s.
                </div>
              )}

              <div className="pt-1">
                <TurnstileWidget
                  onToken={handleToken}
                  onStatusChange={handleStatus}
                  theme="dark"
                />
              </div>

              <button
                type="submit"
                disabled={loading || locked || !canSubmit}
                className="group w-full h-11 rounded-lg bg-gradient-to-r from-fuchsia-500 via-violet-500 to-cyan-400 font-semibold text-sm flex items-center justify-center gap-2 hover:opacity-95 disabled:opacity-50 disabled:cursor-not-allowed shadow-[0_8px_32px_-8px_rgba(168,85,247,0.6)] transition"
              >
                {loading ? (
                  <div className="w-4 h-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                ) : (
                  <>
                    {mode === "login" ? "Acessar console" : "Enviar link de recuperação"}
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition" />
                  </>
                )}
              </button>

              <div className="flex items-center justify-between text-xs text-white/40 pt-1">
                <button type="button" onClick={() => { setMode(mode === "login" ? "reset" : "login"); setErr(null); }} className="hover:text-white">
                  {mode === "login" ? "Esqueci minha senha" : "← Voltar para login"}
                </button>
                <Link to="/" className="hover:text-white">Ir para o site</Link>
              </div>
            </form>
          </div>

          <div className="mt-6 flex items-center justify-center gap-4 text-[10px] text-white/30 tracking-widest">
            <span className="flex items-center gap-1.5"><span className="w-1 h-1 rounded-full bg-emerald-400" /> JWT</span>
            <span>·</span>
            <span>AES-256</span>
            <span>·</span>
            <span>SOC2 READY</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function Field({ icon: Icon, label, children }: { icon: typeof Mail; label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <div className="text-[10px] tracking-widest font-bold text-white/40 mb-1.5">{label.toUpperCase()}</div>
      <div className="flex items-center gap-3 px-3.5 h-11 rounded-lg bg-white/[0.04] border border-white/10 focus-within:border-fuchsia-500/50 focus-within:bg-white/[0.06] transition">
        <Icon className="w-4 h-4 text-white/40 shrink-0" />
        {children}
      </div>
    </label>
  );
}
