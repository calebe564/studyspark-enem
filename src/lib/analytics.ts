// Pequeno wrapper de analytics client-side.
//
// Emite eventos para:
//  - window.dataLayer (compatível com GTM / GA4)
//  - um CustomEvent ("lovable:analytics") — útil para listeners internos / testes
//  - console.info em dev
//
// Para plugar outro provedor (Mixpanel, PostHog, Amplitude), basta escutar
// o CustomEvent ou trocar `track()` aqui.

export type AnalyticsContext = "aulas" | "redacao" | "simulados" | "premium" | "outros";

export type AnalyticsEvent =
  | "premium_lock_viewed"
  | "upgrade_clicked"
  | "checkout_completed";

export interface BaseProps {
  /** Seção/feature de origem (aulas, redacao, simulados, premium, ...) */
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
  if (!source) return "outros";
  const s = source.toLowerCase();
  if (s.includes("aula")) return "aulas";
  if (s.includes("redac")) return "redacao";
  if (s.includes("simulad")) return "simulados";
  if (s.includes("premium")) return "premium";
  return "outros";
}

export function track(event: AnalyticsEvent, props: BaseProps = {}) {
  if (typeof window === "undefined") return; // SSR no-op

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

  // CustomEvent — listeners internos podem reagir (ex: testes, debug overlay)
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
