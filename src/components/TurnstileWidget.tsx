import { useCallback, useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, Loader2, RefreshCw, ShieldOff } from "lucide-react";
import { getTurnstileSiteKey } from "@/lib/turnstile.functions";

declare global {
  interface Window {
    turnstile?: {
      render: (
        el: HTMLElement,
        opts: {
          sitekey: string;
          theme?: "light" | "dark" | "auto";
          callback?: (token: string) => void;
          "error-callback"?: () => void;
          "expired-callback"?: () => void;
        },
      ) => string;
      reset: (id?: string) => void;
      remove: (id?: string) => void;
    };
    onloadTurnstileCallback?: () => void;
  }
}

const SCRIPT_SRC =
  "https://challenges.cloudflare.com/turnstile/v0/api.js?onload=onloadTurnstileCallback&render=explicit";
const SCRIPT_TIMEOUT_MS = 6_000;

let scriptLoadingPromise: Promise<void> | null = null;
function loadScript(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (window.turnstile) return Promise.resolve();
  if (scriptLoadingPromise) return scriptLoadingPromise;
  scriptLoadingPromise = new Promise<void>((resolve, reject) => {
    let settled = false;
    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      scriptLoadingPromise = null; // permite retry
      reject(new Error("turnstile_script_timeout"));
    }, SCRIPT_TIMEOUT_MS);

    window.onloadTurnstileCallback = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve();
    };
    const s = document.createElement("script");
    s.src = SCRIPT_SRC;
    s.async = true;
    s.defer = true;
    s.onerror = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      scriptLoadingPromise = null;
      reject(new Error("turnstile_script_error"));
    };
    document.head.appendChild(s);
  });
  return scriptLoadingPromise;
}

export type TurnstileStatus =
  | "loading"        // buscando siteKey ou carregando script
  | "unconfigured"   // siteKey não configurada no servidor
  | "ready"          // widget renderizado, aguardando interação do usuário
  | "verified"       // token recebido
  | "expired"        // token expirou
  | "error"          // erro durante o desafio
  | "unreachable";   // script bloqueado por rede/ad-blocker

interface Props {
  onToken: (token: string | null) => void;
  onStatusChange?: (status: TurnstileStatus) => void;
  theme?: "light" | "dark" | "auto";
}

export function TurnstileWidget({ onToken, onStatusChange, theme = "dark" }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);
  const [status, setStatus] = useState<TurnstileStatus>("loading");
  const [retryNonce, setRetryNonce] = useState(0);

  const update = useCallback(
    (next: TurnstileStatus) => {
      setStatus(next);
      onStatusChange?.(next);
    },
    [onStatusChange],
  );

  const fetchSiteKey = useServerFn(getTurnstileSiteKey);
  const { data, isLoading: keyLoading, isError: keyError, refetch } = useQuery({
    queryKey: ["turnstile-site-key"],
    queryFn: () => fetchSiteKey(),
    staleTime: Infinity,
    retry: 1,
  });
  const siteKey = data?.siteKey;

  useEffect(() => {
    if (keyLoading) {
      update("loading");
      return;
    }
    if (keyError) {
      update("unreachable");
      onToken(null);
      return;
    }
    if (!siteKey) {
      update("unconfigured");
      onToken(null);
      return;
    }
    if (!containerRef.current) return;

    let cancelled = false;
    update("loading");

    loadScript()
      .then(() => {
        if (cancelled || !containerRef.current || !window.turnstile) return;
        try {
          // limpa renderização anterior (caso de retry)
          if (widgetIdRef.current) {
            try { window.turnstile.remove(widgetIdRef.current); } catch { /* noop */ }
            widgetIdRef.current = null;
          }
          widgetIdRef.current = window.turnstile.render(containerRef.current, {
            sitekey: siteKey,
            theme,
            callback: (token) => {
              update("verified");
              onToken(token);
            },
            "error-callback": () => {
              // O desafio não pôde ser executado (sitekey inválida, rede
              // bloqueada, domínio não autorizado). Modo degradado em vez de
              // travar o formulário - o servidor revalida o token quando existe.
              update("unreachable");
              onToken(null);
            },
            "expired-callback": () => {
              update("expired");
              onToken(null);
            },
          });
          update("ready");
        } catch (e) {
          // Falha de render = problema de configuração (sitekey inválida etc.).
          // Cai em modo degradado para não bloquear login/cadastro.
          console.error("Turnstile render error:", e);
          update("unreachable");
          onToken(null);
        }
      })
      .catch((e: Error) => {
        if (cancelled) return;
        console.warn("Turnstile script falhou:", e.message);
        update("unreachable");
        onToken(null);
      });

    return () => {
      cancelled = true;
      if (widgetIdRef.current && window.turnstile) {
        try { window.turnstile.remove(widgetIdRef.current); } catch { /* noop */ }
        widgetIdRef.current = null;
      }
    };
    // retryNonce força recarregar o efeito ao clicar em "Tentar novamente"
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [siteKey, theme, keyLoading, keyError, retryNonce]);

  const retry = useCallback(() => {
    onToken(null);
    setRetryNonce((n) => n + 1);
    if (keyError) refetch();
  }, [onToken, keyError, refetch]);

  // Watchdog: nunca deixar o usuário preso em "loading".
  useEffect(() => {
    if (status !== "loading") return;
    const t = window.setTimeout(() => {
      setStatus((cur) => {
        if (cur !== "loading") return cur;
        onStatusChange?.("unreachable");
        onToken(null);
        return "unreachable";
      });
    }, SCRIPT_TIMEOUT_MS + 1_500);
    return () => window.clearTimeout(t);
  }, [status, retryNonce, onStatusChange, onToken]);

  // ---------- Estados visuais ----------
  // IMPORTANTE: o container do widget é SEMPRE renderizado - senão o efeito
  // acima nunca encontra o ref e o captcha fica preso em "loading".

  return (
    <div>
      <div ref={containerRef} className={status === "ready" || status === "verified" || status === "error" || status === "expired" ? "" : "hidden"} />

      {status === "loading" && (
        <div className="flex items-center gap-2 text-[11px] text-muted-foreground px-3 py-2.5 rounded-lg bg-muted/40 border border-border">
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
          Carregando verificação anti-bot…
        </div>
      )}

      {status === "unconfigured" && (
        <div className="flex items-start gap-2 text-[11px] text-amber-800 dark:text-amber-200 px-3 py-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30">
          <ShieldOff className="w-3.5 h-3.5 mt-0.5 shrink-0" />
          <div>
            <div className="font-semibold">Captcha não configurado</div>
            <div className="text-amber-700/80 dark:text-amber-200/70 mt-0.5">
              O acesso continua liberado em modo degradado. Configure as chaves do
              Turnstile para reativar a proteção.
            </div>
          </div>
        </div>
      )}

      {status === "unreachable" && (
        <div className="flex items-start gap-2 text-[11px] text-amber-800 dark:text-amber-200 px-3 py-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30">
          <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
          <div className="flex-1">
            <div className="font-semibold">Captcha indisponível</div>
            <div className="text-amber-700/80 dark:text-amber-200/70 mt-0.5">
              Não foi possível carregar o desafio (rede bloqueada ou bloqueador de
              anúncios ativo). Você pode continuar mesmo assim.
            </div>
            <button
              type="button"
              onClick={retry}
              className="inline-flex items-center gap-1 mt-1.5 text-amber-900 hover:text-amber-950 dark:text-amber-100 dark:hover:text-white underline underline-offset-2"
            >
              <RefreshCw className="w-3 h-3" /> Tentar novamente
            </button>
          </div>
        </div>
      )}

      {(status === "error" || status === "expired") && (
        <div className="flex items-center justify-between gap-2 text-[11px] text-rose-700 dark:text-rose-200 mt-1.5 px-3 py-2 rounded-lg bg-rose-500/10 border border-rose-500/30">
          <span>
            {status === "expired"
              ? "Verificação expirou. Refaça o desafio."
              : "Falha ao validar o captcha."}
          </span>
          <button
            type="button"
            onClick={retry}
            className="inline-flex items-center gap-1 hover:text-rose-900 dark:hover:text-white underline underline-offset-2"
          >
            <RefreshCw className="w-3 h-3" /> Tentar novamente
          </button>
        </div>
      )}
    </div>
  );
}
