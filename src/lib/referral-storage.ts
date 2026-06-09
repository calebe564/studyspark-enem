// Helpers browser-side para guardar código de convite pendente.
const KEY = "bomestudo:pending_invite";
const EXP_MS = 1000 * 60 * 60 * 24 * 30; // 30 dias

export function setPendingInvite(code: string) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(KEY, JSON.stringify({ code: code.toUpperCase(), ts: Date.now() }));
  } catch {}
}

export function getPendingInvite(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as { code: string; ts: number };
    if (Date.now() - v.ts > EXP_MS) {
      localStorage.removeItem(KEY);
      return null;
    }
    return v.code;
  } catch {
    return null;
  }
}

export function clearPendingInvite() {
  if (typeof window === "undefined") return;
  try { localStorage.removeItem(KEY); } catch {}
}

// Hash leve do device — sem fingerprint invasivo.
export function getDeviceHash(): string {
  if (typeof window === "undefined") return "";
  const parts = [
    navigator.userAgent,
    navigator.language,
    screen.width + "x" + screen.height,
    new Date().getTimezoneOffset().toString(),
  ].join("|");
  // simple djb2
  let h = 5381;
  for (let i = 0; i < parts.length; i++) h = ((h << 5) + h) + parts.charCodeAt(i);
  return Math.abs(h).toString(36);
}
