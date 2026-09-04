// Monitoramento de erro em produção, sem depender de serviço externo (Sentry etc).
// Captura erros não tratados (window.onerror), promises rejeitadas sem catch
// (unhandledrejection) e envia para a tabela app_error_logs no Supabase.
// Best-effort: uma falha aqui nunca deve gerar novo erro nem travar a UI.
import { supabase } from "@/integrations/supabase/client";

// Tabela de log criada por migração e ainda ausente nos tipos gerados do banco.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any;

let initialized = false;
const seen = new Set<string>();
const MAX_PER_SESSION = 20; // evita inundar o banco se um erro entrar em loop

function fingerprint(message: string, stack?: string | null) {
  return `${message}::${(stack ?? "").slice(0, 200)}`;
}

async function report(entry: { message: string; stack?: string | null; source: string }) {
  try {
    const key = fingerprint(entry.message, entry.stack);
    if (seen.has(key) || seen.size >= MAX_PER_SESSION) return;
    seen.add(key);

    const { data } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));

    await db.from("app_error_logs").insert({
      message: entry.message.slice(0, 2000),
      stack: entry.stack ? entry.stack.slice(0, 8000) : null,
      source: entry.source,
      url: typeof window !== "undefined" ? window.location.href.slice(0, 500) : null,
      user_agent: typeof navigator !== "undefined" ? navigator.userAgent.slice(0, 500) : null,
      user_id: data.user?.id ?? null,
    });
  } catch {
    // Nunca deixar o próprio logging de erro gerar mais ruído.
  }
}

export function initErrorLogging() {
  if (initialized || typeof window === "undefined") return;
  initialized = true;

  window.addEventListener("error", (event) => {
    report({
      message: event.message || "Erro desconhecido",
      stack: event.error?.stack ?? null,
      source: "window.onerror",
    });
  });

  window.addEventListener("unhandledrejection", (event) => {
    const reason = event.reason;
    const message =
      typeof reason === "string" ? reason : reason?.message || "Promise rejeitada sem tratamento";
    report({
      message,
      stack: reason?.stack ?? null,
      source: "unhandledrejection",
    });
  });
}

export function reportCaughtError(error: unknown, source = "error-boundary") {
  const message = error instanceof Error ? error.message : String(error);
  const stack = error instanceof Error ? error.stack : null;
  void report({ message, stack, source });
}
