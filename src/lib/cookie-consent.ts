// Consentimento de cookies (LGPD). Enquanto o usuário não decidir, nenhum
// dado de analytics/rastreamento é coletado — nem no dataLayer (GTM/GA4)
// nem persistido no Supabase (funnel_events). Cookies estritamente
// necessários (sessão de login, tema claro/escuro) nunca dependem disso.
const STORAGE_KEY = "provaz:cookie-consent:v1";
const EVENT_NAME = "provaz:cookie-consent-changed";

export type ConsentStatus = "accepted" | "rejected";

export function getCookieConsent(): ConsentStatus | null {
  if (typeof window === "undefined") return null;
  try {
    const v = window.localStorage.getItem(STORAGE_KEY);
    return v === "accepted" || v === "rejected" ? v : null;
  } catch {
    return null;
  }
}

export function setCookieConsent(status: ConsentStatus) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, status);
    window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: status }));
  } catch {
    // ignore
  }
}

/** Remove a escolha salva, fazendo o banner aparecer de novo (ex: link "Gerenciar cookies"). */
export function resetCookieConsent() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: null }));
  } catch {
    // ignore
  }
}

/** Só true depois que o usuário aceitou explicitamente. */
export function hasAnalyticsConsent(): boolean {
  return getCookieConsent() === "accepted";
}

export function onCookieConsentChange(cb: (status: ConsentStatus | null) => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = (e: Event) => cb((e as CustomEvent<ConsentStatus | null>).detail);
  window.addEventListener(EVENT_NAME, handler);
  return () => window.removeEventListener(EVENT_NAME, handler);
}
