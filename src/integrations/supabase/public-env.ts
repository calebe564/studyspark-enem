// Configuração PÚBLICA do Supabase (URL + chave publicável/anon).
//
// O cliente Supabase do navegador lê as variáveis de build
// (VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY), mas o deploy pode
// ser construído sem elas — foi o que derrubou o site em 2026-12-04:
// o bundle saiu sem a URL, o primeiro acesso ao cliente lançava
// "Missing Supabase environment variable(s)" e o error boundary do router
// quebrava TODAS as rotas (SSR continuava 200, porque o servidor tem as
// variáveis em process.env).
//
// Para o app não depender só do build, o servidor injeta esses dois
// valores PÚBLICOS no HTML durante o SSR (window.__PROVAZ_ENV__, ver
// RootShell em src/routes/__root.tsx) e o cliente os usa como fallback.
// URL + chave publicável já vão para o navegador em qualquer build normal
// — não há segredo aqui (a service_role key nunca sai do servidor).

export type PublicSupabaseEnv = {
  supabaseUrl: string;
  publishableKey: string;
};

declare global {
  interface Window {
    __PROVAZ_ENV__?: PublicSupabaseEnv;
  }
}

function readProcessEnv(): PublicSupabaseEnv | null {
  try {
    const proc = (
      globalThis as { process?: { env?: Record<string, string | undefined> } }
    ).process;
    const url = proc?.env?.SUPABASE_URL;
    const key = proc?.env?.SUPABASE_PUBLISHABLE_KEY;
    if (url && key) return { supabaseUrl: url, publishableKey: key };
  } catch {
    // sem process (navegador) ou sem permissão: sem fallback por aqui
  }
  return null;
}

/**
 * Lê a config pública do Supabase em ordem de preferência:
 * 1) injetada no HTML pelo servidor (window.__PROVAZ_ENV__);
 * 2) process.env (SSR / worker).
 * No navegador sem injeção, devolve null.
 */
export function getPublicSupabaseEnv(): PublicSupabaseEnv | null {
  if (typeof window !== "undefined") {
    const injected = window.__PROVAZ_ENV__;
    if (injected?.supabaseUrl && injected?.publishableKey) return injected;
  }
  return readProcessEnv();
}

/**
 * Só faz sentido durante o SSR (shell): lê process.env no servidor.
 * No navegador devolve null — o shell não é re-renderizado no cliente,
 * então não há risco de hydration mismatch por aqui.
 */
export function getServerPublicSupabaseEnv(): PublicSupabaseEnv | null {
  if (typeof window !== "undefined") return null;
  return readProcessEnv();
}

/**
 * O erro lançado quando o cliente Supabase não encontra URL/chave
 * (nem no build, nem no HTML injetado, nem no process.env). Usado pelo
 * error boundary do router para mostrar a causa exata em vez do texto
 * genérico — foi o erro que derrubou o site inteiro em 2026-12-04.
 */
export function isMissingSupabaseEnvError(error: unknown): boolean {
  return (
    error instanceof Error &&
    error.message.startsWith("Missing Supabase environment variable")
  );
}
