import type { StudyPlan } from "@/lib/studyPlan";
import { loadReviews, bucketReviews } from "@/lib/reviews";

export type NotifType =
  | "streak_risk"
  | "mission_pending"
  | "weekly_goal"
  | "level_up"
  | "review_due";

export interface AppNotification {
  id: string;
  type: NotifType;
  title: string;
  body: string;
  createdAt: number;
  read: boolean;
  cta?: { label: string; to: string };
}

export interface NotifPrefs {
  streak_risk: boolean;
  mission_pending: boolean;
  weekly_goal: boolean;
  level_up: boolean;
  review_due: boolean;
  pushEnabled: boolean;
  quietStart: number; // hour 0-23
  quietEnd: number;
}

export const DEFAULT_PREFS: NotifPrefs = {
  streak_risk: true,
  mission_pending: true,
  weekly_goal: true,
  level_up: true,
  review_due: true,
  pushEnabled: false,
  quietStart: 22,
  quietEnd: 7,
};

const NOTIF_KEY = "be:notifs:v1";
const PREFS_KEY = "be:notifs:prefs:v1";
const LASTGEN_KEY = "be:notifs:lastgen";
const LASTACTIVE_KEY = "be:lastActive";
const LEVEL_NOTIF_KEY = "be:notifs:lastLevel";

export function loadNotifs(): AppNotification[] {
  try { return JSON.parse(localStorage.getItem(NOTIF_KEY) || "[]"); } catch { return []; }
}
export function saveNotifs(items: AppNotification[]) {
  try { localStorage.setItem(NOTIF_KEY, JSON.stringify(items.slice(0, 50))); } catch {}
}
export function loadPrefs(): NotifPrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    return raw ? { ...DEFAULT_PREFS, ...JSON.parse(raw) } : DEFAULT_PREFS;
  } catch { return DEFAULT_PREFS; }
}
export function savePrefs(p: NotifPrefs) {
  try { localStorage.setItem(PREFS_KEY, JSON.stringify(p)); } catch {}
}

export function markAllRead() {
  const items = loadNotifs().map((n) => ({ ...n, read: true }));
  saveNotifs(items);
  return items;
}
export function markRead(id: string) {
  const items = loadNotifs().map((n) => (n.id === id ? { ...n, read: true } : n));
  saveNotifs(items);
  return items;
}
export function clearAll() {
  saveNotifs([]);
  return [];
}

export function touchActive() {
  try { localStorage.setItem(LASTACTIVE_KEY, String(Date.now())); } catch {}
}
function lastActive(): number {
  try { return Number(localStorage.getItem(LASTACTIVE_KEY) || Date.now()); } catch { return Date.now(); }
}

function inQuietHours(p: NotifPrefs): boolean {
  const h = new Date().getHours();
  const { quietStart: s, quietEnd: e } = p;
  if (s === e) return false;
  return s < e ? h >= s && h < e : h >= s || h < e;
}

function tryBrowserPush(n: AppNotification, p: NotifPrefs) {
  if (!p.pushEnabled || inQuietHours(p)) return;
  if (typeof window === "undefined" || !("Notification" in window)) return;
  if (Notification.permission !== "granted") return;
  try { new Notification(n.title, { body: n.body, icon: "/favicon.ico", tag: n.type }); } catch {}
}

function add(items: AppNotification[], n: Omit<AppNotification, "id" | "createdAt" | "read">, prefs: NotifPrefs): AppNotification[] {
  if (!prefs[n.type]) return items;
  // dedupe: if same type exists in last 6h, skip
  const sixH = Date.now() - 6 * 60 * 60 * 1000;
  if (items.some((x) => x.type === n.type && x.createdAt > sixH)) return items;
  const full: AppNotification = {
    ...n,
    id: `${n.type}-${Date.now()}`,
    createdAt: Date.now(),
    read: false,
  };
  tryBrowserPush(full, prefs);
  return [full, ...items];
}

const STREAK_MSGS = [
  (d: number) => `Você está há ${d} dia${d > 1 ? "s" : ""} sem estudar — não perca sua sequência! 🔥`,
  () => "Sua chama está prestes a apagar. Faça uma missão rápida para manter o streak.",
];
const MISSION_MSGS = [
  (n: number) => `Você tem ${n} missão${n > 1 ? "ões" : ""} pendente${n > 1 ? "s" : ""} hoje. Bora terminar?`,
  () => "10 minutinhos resolvem suas missões de hoje. Vamos? ⚡",
];
const WEEKLY_MSGS = [
  () => "Sua meta semanal está em risco. Estude um pouco hoje para não atrasar o plano.",
];
const LEVEL_MSGS = [
  (xpLeft: number, lvl: number) => `Falta pouco para o nível ${lvl}! Apenas ${xpLeft} XP — você consegue. 🚀`,
];
const REVIEW_MSGS = [
  (n: number) => `${n} revisão${n > 1 ? "ões" : ""} esperando você. Revise antes de esquecer!`,
  () => "A curva do esquecimento te lembra: hora de revisar 🧠",
];

const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];

/** Generate notifications based on current app state. Idempotent per hour. */
export function generateNotifications(plan: StudyPlan | null): AppNotification[] {
  const prefs = loadPrefs();
  let items = loadNotifs();
  const now = Date.now();
  const lastGen = Number(localStorage.getItem(LASTGEN_KEY) || 0);
  if (now - lastGen < 30 * 60 * 1000) return items; // throttle 30min

  // 1. Streak risk (>= 1 day inactive)
  const inactiveMs = now - lastActive();
  const days = Math.floor(inactiveMs / (24 * 60 * 60 * 1000));
  if (plan && days >= 1 && plan.streak > 0) {
    items = add(items, {
      type: "streak_risk",
      title: "Sua sequência está em risco 🔥",
      body: pick(STREAK_MSGS)(days),
      cta: { label: "Estudar agora", to: "/dashboard" },
    }, prefs);
  }

  // 2. Mission pending
  if (plan) {
    const pending = plan.missions.filter((m) => !m.done && !m.premium).length;
    const hour = new Date().getHours();
    if (pending > 0 && hour >= 12) {
      items = add(items, {
        type: "mission_pending",
        title: "Missões te esperando ⚡",
        body: pick(MISSION_MSGS)(pending),
        cta: { label: "Ver missões", to: "/dashboard" },
      }, prefs);
    }
  }

  // 3. Weekly goal at risk (low completion + late in week)
  if (plan) {
    const dow = new Date().getDay(); // 0 sun, 6 sat
    const doneRatio = plan.missions.filter((m) => m.done).length / Math.max(1, plan.missions.length);
    if (dow >= 4 && doneRatio < 0.5) {
      items = add(items, {
        type: "weekly_goal",
        title: "Meta semanal em risco 📊",
        body: pick(WEEKLY_MSGS)(),
        cta: { label: "Acelerar", to: "/dashboard" },
      }, prefs);
    }
  }

  // 4. Level up close (within 100 XP) — only if not already notified for this level
  if (plan) {
    const inLevel = plan.xp % 500;
    const xpLeft = 500 - inLevel;
    const lastLvlKey = Number(localStorage.getItem(LEVEL_NOTIF_KEY) || 0);
    if (xpLeft <= 100 && plan.userLevel !== lastLvlKey) {
      items = add(items, {
        type: "level_up",
        title: "Quase lá! ⭐",
        body: pick(LEVEL_MSGS)(xpLeft, plan.userLevel + 1),
        cta: { label: "Ganhar XP", to: "/dashboard" },
      }, prefs);
      try { localStorage.setItem(LEVEL_NOTIF_KEY, String(plan.userLevel)); } catch {}
    }
  }

  // 5. Reviews due
  const reviews = loadReviews();
  if (reviews.length > 0) {
    const b = bucketReviews(reviews);
    const due = b.overdue.length + b.today.length;
    if (due > 0) {
      items = add(items, {
        type: "review_due",
        title: "Hora de revisar 🧠",
        body: pick(REVIEW_MSGS)(due),
        cta: { label: "Ir para revisões", to: "/revisoes" },
      }, prefs);
    }
  }

  saveNotifs(items);
  try { localStorage.setItem(LASTGEN_KEY, String(now)); } catch {}
  return items;
}

export async function requestPushPermission(): Promise<boolean> {
  if (typeof window === "undefined" || !("Notification" in window)) return false;
  if (Notification.permission === "granted") return true;
  if (Notification.permission === "denied") return false;
  const r = await Notification.requestPermission();
  return r === "granted";
}

export function timeAgo(ts: number): string {
  const diff = Date.now() - ts;
  const m = Math.floor(diff / 60000);
  if (m < 1) return "agora";
  if (m < 60) return `${m}min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  const d = Math.floor(h / 24);
  return `${d}d`;
}

export const NOTIF_META: Record<NotifType, { label: string; emoji: string; description: string }> = {
  streak_risk: { label: "Risco de quebrar sequência", emoji: "🔥", description: "Avisa quando você está prestes a perder o streak." },
  mission_pending: { label: "Missões pendentes", emoji: "⚡", description: "Lembra das missões diárias não concluídas." },
  weekly_goal: { label: "Meta semanal", emoji: "📊", description: "Alerta quando o ritmo está abaixo do plano." },
  level_up: { label: "Próximo nível", emoji: "⭐", description: "Te empurra quando falta pouco para subir de nível." },
  review_due: { label: "Revisões", emoji: "🧠", description: "Lembra de revisar conteúdos antes de esquecer." },
};
