// Pequeno wrapper de analytics client-side.
//
// Emite eventos para:
//  - window.dataLayer (compatível com GTM / GA4)
//  - um CustomEvent ("lovable:analytics") - útil para listeners internos / testes
//  - console.info em dev
//  - tabela `funnel_events` no Supabase (para etapas do funil de conversão)
//
// Para plugar outro provedor (Mixpanel, PostHog, Amplitude), basta escutar
// o CustomEvent ou trocar `track()` aqui.

import { supabase } from "@/integrations/supabase/client";
import { hasAnalyticsConsent } from "@/lib/cookie-consent";

export type AnalyticsContext = "aulas" | "redacao" | "simulados" | "premium" | "geral";

export type AnalyticsEvent =
  | "premium_lock_viewed"
  | "upgrade_clicked"
  | "checkout_completed"
  | "free_trial_expired_blocked"
  | "free_trial_upgrade_clicked"
  | "free_trial_back_to_landing"
  // Conversão / Landing
  | "cta_click"
  | "section_view"
  // Funil
  | "funnel_step";

/** Dispara o evento `cta_click` para medir conversão de botões da landing. */
export function trackCta(source: string, props: BaseProps = {}) {
  track("cta_click", { ...props, source, context: props.context ?? resolveContext(source) });
}

/** Dispara o evento `section_view` uma única vez por sessão para cada seção. */
export function trackSectionView(section: string, props: BaseProps = {}) {
  if (typeof window === "undefined") return;
  try {
    const key = `lovable:section_view:${section}`;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
  } catch {
    // ignore
  }
  track("section_view", { ...props, source: section, context: props.context ?? "geral" });
}

/**
 * Passos canônicos do funil de conversão.
 * landing → diagnostic_started → diagnostic_completed → premium_block_viewed → checkout_started → checkout_completed
 */
export type FunnelStep =
  | "landing_view"
  | "diagnostic_started"
  | "diagnostic_completed"
  | "premium_block_viewed"
  | "checkout_started"
  | "checkout_completed"
  | "checkout_failed";

export interface BaseProps {
  /** Seção/feature de origem (aulas, redacao, simulados, premium, geral) */
  context?: AnalyticsContext | string;
  /** Identificador granular (ex: "premium_gate", "premium_hero") */
  source?: string;
  /** Rota onde o evento ocorreu */
  from?: string;
  /** Plano relacionado (quando aplicável) */
  plan?: string;
  /** Extras livres */
  [key: string]: unknown;
}

/**
 * Mapeia o `source` (livre) para uma categoria de contexto fixa,
 * facilitando a segmentação no dashboard de analytics.
 */
export function resolveContext(source?: string): AnalyticsContext {
  if (!source) return "geral";
  const s = source.toLowerCase();
  if (s.includes("aula")) return "aulas";
  if (s.includes("redac")) return "redacao";
  if (s.includes("simulad")) return "simulados";
  if (s.includes("premium") || s.includes("checkout") || s.includes("upgrade")) return "premium";
  return "geral";
}

const SESSION_KEY = "lovable:funnel:session";

/** Garante um session_id estável para rastrear visitantes anônimos. */
function getSessionId(): string | null {
  if (typeof window === "undefined") return null;
  try {
    let id = sessionStorage.getItem(SESSION_KEY);
    if (!id) {
      id =
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `sess_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
      sessionStorage.setItem(SESSION_KEY, id);
    }
    return id;
  } catch {
    return null;
  }
}

/**
 * Agenda trabalho não-crítico fora da thread principal de renderização.
 * - Usa `requestIdleCallback` quando disponível (ocioso entre tasks).
 * - Fallback para `setTimeout(fn, 0)` em browsers sem suporte (Safari).
 * Eventos críticos (checkout_completed / checkout_failed) bypassam isso
 * via `immediate: true` para garantir entrega antes de navegação.
 */
function scheduleIdle(fn: () => void, timeout = 2000) {
  if (typeof window === "undefined") return;
  const w = window as unknown as {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
  };
  if (typeof w.requestIdleCallback === "function") {
    w.requestIdleCallback(fn, { timeout });
  } else {
    setTimeout(fn, 0);
  }
}

/** Eventos que NÃO podem ser deferidos (perderiam contexto após navegação). */
const IMMEDIATE_STEPS = new Set<FunnelStep>(["checkout_completed", "checkout_failed"]);

export function track(event: AnalyticsEvent, props: BaseProps = {}) {
  if (typeof window === "undefined") return; // SSR no-op
  // LGPD: sem consentimento explícito de cookies, não coleta nada.
  if (!hasAnalyticsConsent()) return;

  const payload = {
    event,
    context: props.context ?? resolveContext(props.source),
    ts: Date.now(),
    ...props,
  };

  // GTM / GA4 dataLayer
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const w = window as any;
  w.dataLayer = w.dataLayer ?? [];
  w.dataLayer.push(payload);

  try {
    window.dispatchEvent(new CustomEvent("lovable:analytics", { detail: payload }));
  } catch {
    // ignore
  }

  if (import.meta.env.DEV) {
    // eslint-disable-next-line no-console
    console.info("[analytics]", event, payload);
  }
}

/**
 * Registra um passo do funil de conversão.
 * - Emite o evento genérico `funnel_step` (GTM/dataLayer) imediatamente (barato).
 * - Persiste em `public.funnel_events` de forma deferida (idle) para não
 *   competir com hidratação/LCP. Eventos críticos bypassam o defer.
 */
export async function trackFunnelStep(
  step: FunnelStep,
  props: BaseProps & { context?: AnalyticsContext | string } = {},
) {
  if (typeof window === "undefined") return;
  // LGPD: sem consentimento explícito de cookies, não coleta nada.
  if (!hasAnalyticsConsent()) return;

  const context = (props.context ?? resolveContext(props.source)) as string;

  // 1) Camada client (síncrona, barata) - sempre imediata
  track("funnel_step", { ...props, context, step });

  // 2) Persistência no Supabase - deferida quando possível
  const persist = async () => {
    try {
      // getSession lê do storage (sem round-trip), ao contrário de getUser()
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const session_id = getSessionId();
      const from_path =
        (typeof props.from === "string" && props.from) ||
        (typeof window !== "undefined" ? window.location.pathname : null);

      const { metadata, ...known } = props as BaseProps & { metadata?: Record<string, unknown> };
      const extraMeta: Record<string, unknown> = { ...metadata };
      for (const k of Object.keys(known)) {
        if (!["context", "source", "from", "plan"].includes(k)) {
          extraMeta[k] = (known as Record<string, unknown>)[k];
        }
      }

      await supabase.from("funnel_events").insert({
        user_id: session?.user?.id ?? null,
        session_id,
        context,
        step,
        source: (props.source as string | undefined) ?? null,
        from_path,
        plan: (props.plan as string | undefined) ?? null,
        metadata: extraMeta as never,
      });
    } catch (err) {
      if (import.meta.env.DEV) {
        // eslint-disable-next-line no-console
        console.warn("[analytics] funnel insert failed", err);
      }
    }
  };

  if (IMMEDIATE_STEPS.has(step)) {
    // Checkout completed/failed: enviar imediatamente - usuário pode navegar.
    await persist();
  } else {
    // Demais passos (landing_view, premium_block_viewed, etc.):
    // adiar para idle para liberar a thread principal e melhorar TBT.
    scheduleIdle(() => {
      void persist();
    });
  }
}
