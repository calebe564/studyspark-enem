// Gerenciamento de consentimento de cookies (LGPD).
// Nenhum rastreamento não essencial deve rodar antes de hasCookieConsent() === true.

export type CookieConsentChoice = "accepted" | "rejected";

export const COOKIE_CONSENT_KEY = "provaz_cookie_consent";
export const COOKIE_CONSENT_EVENT = "provaz:cookie-consent";

export function getCookieConsent(): CookieConsentChoice | null {
  if (typeof window === "undefined") return null;
  try {
    const value = window.localStorage.getItem(COOKIE_CONSENT_KEY);
    return value === "accepted" || value === "rejected" ? value : null;
  } catch {
    return null;
  }
}

/** Retorna true somente se o usuário aceitou explicitamente os cookies. */
export function hasCookieConsent(): boolean {
  return getCookieConsent() === "accepted";
}

export function setCookieConsent(choice: CookieConsentChoice): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(COOKIE_CONSENT_KEY, choice);
    window.dispatchEvent(new CustomEvent(COOKIE_CONSENT_EVENT, { detail: choice }));
  } catch {
    // localStorage indisponível — o consentimento não será persistido.
  }
}

/**
 * Registra um callback que só executa quando há consentimento (imediatamente
 * se já aceito, ou assim que o usuário aceitar). Retorna função de cleanup.
 */
export function onCookieConsentGranted(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  if (hasCookieConsent()) {
    callback();
    return () => {};
  }
  const handler = (event: Event) => {
    if ((event as CustomEvent).detail === "accepted") callback();
  };
  window.addEventListener(COOKIE_CONSENT_EVENT, handler);
  return () => window.removeEventListener(COOKIE_CONSENT_EVENT, handler);
}

/** Alias semântico: consentimento para análise = cookies aceitos. */
export function hasAnalyticsConsent(): boolean {
  return hasCookieConsent();
}

/** Limpa a escolha salva, fazendo o banner reaparecer (link no rodapé). */
export function resetCookieConsent(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(COOKIE_CONSENT_KEY);
    window.dispatchEvent(new CustomEvent(COOKIE_CONSENT_EVENT, { detail: null }));
    window.location.reload();
  } catch {
    // ignore
  }
}
