// Catálogo de avatares — emoji + gradiente por categoria.
// Regras de desbloqueio por avatar (nível mínimo, streak, ranking semanal, premium).

export type AvatarCategory = "animais" | "anime" | "jogos" | "tecnologia" | "futurista" | "cyberpunk";

export type AvatarUnlock = {
  level?: number;       // nível mínimo (XP)
  streak?: number;      // dias de streak
  weeklyTop?: number;   // posição mínima no ranking semanal (ex: 10 = top 10)
  premium?: boolean;    // exige assinatura ativa
};

export type Avatar = {
  id: string;
  emoji: string;
  name: string;
  category: AvatarCategory;
  gradient: string;     // tailwind gradient classes (from-... via-... to-...)
  ring: string;         // tailwind ring color
  unlock?: AvatarUnlock; // se ausente, é livre
};

export const CATEGORIES: { id: AvatarCategory; label: string; emoji: string; gradient: string }[] = [
  { id: "animais",    label: "Animais",    emoji: "🦁", gradient: "from-amber-400 to-orange-600" },
  { id: "anime",      label: "Anime",      emoji: "⚡", gradient: "from-pink-500 to-rose-600" },
  { id: "jogos",      label: "Jogos",      emoji: "🎮", gradient: "from-emerald-400 to-green-600" },
  { id: "tecnologia", label: "Tecnologia", emoji: "💻", gradient: "from-sky-400 to-blue-600" },
  { id: "futurista",  label: "Futurista",  emoji: "🚀", gradient: "from-violet-500 to-fuchsia-600" },
  { id: "cyberpunk",  label: "Cyberpunk",  emoji: "🤖", gradient: "from-cyan-400 to-purple-600" },
];

const A = (
  id: string, emoji: string, name: string, category: AvatarCategory,
  gradient: string, ring: string, unlock?: AvatarUnlock,
): Avatar => ({ id, emoji, name, category, gradient, ring, unlock });

export const AVATARS: Avatar[] = [
  // Animais — base livre, top com streak/ranking
  A("animais-01", "🦁", "Leão Alfa",     "animais", "from-amber-400 via-orange-500 to-red-500",      "ring-amber-400/60"),
  A("animais-02", "🐺", "Lobo Solitário","animais", "from-zinc-400 via-slate-500 to-zinc-700",       "ring-slate-300/60"),
  A("animais-03", "🦊", "Raposa Esperta","animais", "from-orange-400 via-amber-500 to-rose-500",     "ring-orange-300/60"),
  A("animais-04", "🐯", "Tigre",         "animais", "from-orange-500 via-red-500 to-yellow-500",     "ring-orange-400/60"),
  A("animais-05", "🦅", "Águia",         "animais", "from-stone-400 via-amber-700 to-stone-800",     "ring-amber-400/60", { level: 3 }),
  A("animais-06", "🐉", "Dragão",        "animais", "from-emerald-500 via-green-600 to-teal-700",    "ring-emerald-400/60", { level: 8 }),
  A("animais-07", "🦈", "Tubarão",       "animais", "from-sky-400 via-blue-500 to-slate-700",        "ring-sky-300/60", { streak: 7 }),
  A("animais-08", "🦄", "Unicórnio",     "animais", "from-fuchsia-400 via-pink-400 to-violet-400",   "ring-fuchsia-300/60", { weeklyTop: 10 }),

  // Anime
  A("anime-01", "⚡", "Trovão",         "anime", "from-yellow-300 via-amber-400 to-orange-500",     "ring-yellow-300/60"),
  A("anime-02", "🔥", "Chama Viva",     "anime", "from-orange-400 via-red-500 to-rose-600",        "ring-orange-300/60"),
  A("anime-03", "🌸", "Pétala",         "anime", "from-pink-300 via-rose-400 to-fuchsia-500",      "ring-pink-300/60"),
  A("anime-04", "👁️", "Sharingan",      "anime", "from-red-500 via-rose-600 to-black",             "ring-red-400/70"),
  A("anime-05", "🗡️", "Espadachim",    "anime", "from-slate-300 via-zinc-400 to-slate-700",       "ring-slate-300/60", { level: 5 }),
  A("anime-06", "🌀", "Rasengan",       "anime", "from-cyan-300 via-sky-500 to-blue-700",          "ring-cyan-300/70", { level: 10 }),
  A("anime-07", "💀", "Shinigami",      "anime", "from-violet-500 via-purple-700 to-black",        "ring-violet-400/70", { streak: 14 }),
  A("anime-08", "👑", "Rei Pirata",     "anime", "from-amber-300 via-yellow-500 to-orange-600",    "ring-amber-300/70", { premium: true }),

  // Jogos
  A("jogos-01", "🎮", "Player One",     "jogos", "from-emerald-400 via-green-500 to-lime-500",     "ring-emerald-300/60"),
  A("jogos-02", "🕹️", "Arcade",         "jogos", "from-fuchsia-500 via-pink-500 to-red-500",       "ring-fuchsia-400/60"),
  A("jogos-03", "🎯", "Sniper",         "jogos", "from-red-500 via-rose-600 to-zinc-800",          "ring-red-400/60"),
  A("jogos-04", "🏆", "Conquistador",   "jogos", "from-amber-300 via-yellow-500 to-orange-600",    "ring-amber-300/60"),
  A("jogos-05", "⚔️", "PvP",            "jogos", "from-slate-400 via-zinc-500 to-stone-700",       "ring-slate-300/60", { level: 4 }),
  A("jogos-06", "🛡️", "Tank",           "jogos", "from-blue-500 via-indigo-600 to-slate-800",      "ring-blue-400/60", { level: 7 }),
  A("jogos-07", "💎", "Diamante",       "jogos", "from-cyan-300 via-sky-400 to-blue-500",          "ring-cyan-300/70", { weeklyTop: 10 }),
  A("jogos-08", "👾", "Boss Final",     "jogos", "from-violet-500 via-fuchsia-600 to-pink-600",    "ring-violet-400/70", { premium: true }),

  // Tecnologia
  A("tec-01", "💻", "Coder",            "tecnologia", "from-sky-400 via-blue-500 to-indigo-600",   "ring-sky-300/60"),
  A("tec-02", "⚙️", "Engenheiro",       "tecnologia", "from-zinc-400 via-slate-500 to-zinc-700",   "ring-slate-300/60"),
  A("tec-03", "🧠", "Mente",            "tecnologia", "from-pink-400 via-rose-500 to-fuchsia-600", "ring-pink-300/60"),
  A("tec-04", "🔬", "Cientista",        "tecnologia", "from-emerald-400 via-teal-500 to-cyan-600", "ring-emerald-300/60"),
  A("tec-05", "🛰️", "Satélite",         "tecnologia", "from-slate-400 via-blue-700 to-indigo-900", "ring-blue-400/60", { level: 6 }),
  A("tec-06", "📡", "Sinal",            "tecnologia", "from-cyan-300 via-sky-500 to-blue-700",     "ring-cyan-300/60", { level: 12 }),
  A("tec-07", "⚛️", "Quantum",          "tecnologia", "from-indigo-400 via-violet-500 to-fuchsia-600", "ring-indigo-300/70", { streak: 21 }),
  A("tec-08", "🧬", "DNA",              "tecnologia", "from-emerald-300 via-teal-400 to-sky-500",  "ring-emerald-300/70", { premium: true }),

  // Futurista
  A("fut-01", "🚀", "Foguete",          "futurista", "from-violet-500 via-fuchsia-500 to-pink-500", "ring-violet-300/60"),
  A("fut-02", "🛸", "OVNI",             "futurista", "from-emerald-400 via-cyan-500 to-violet-600", "ring-emerald-300/60"),
  A("fut-03", "🌌", "Galáxia",          "futurista", "from-indigo-600 via-violet-700 to-fuchsia-700", "ring-indigo-400/70"),
  A("fut-04", "✨", "Estelar",          "futurista", "from-amber-300 via-pink-400 to-violet-500",   "ring-amber-300/60"),
  A("fut-05", "🪐", "Saturno",          "futurista", "from-orange-300 via-amber-500 to-rose-600",   "ring-orange-300/60", { level: 5 }),
  A("fut-06", "☄️", "Cometa",           "futurista", "from-sky-300 via-cyan-400 to-violet-500",     "ring-cyan-300/60", { level: 15 }),
  A("fut-07", "🌠", "Supernova",        "futurista", "from-fuchsia-400 via-violet-500 to-indigo-600", "ring-fuchsia-300/70", { weeklyTop: 3 }),
  A("fut-08", "👽", "Alien Premium",    "futurista", "from-lime-300 via-emerald-500 to-teal-600",   "ring-lime-300/70", { premium: true }),

  // Cyberpunk
  A("cyber-01", "🤖", "Synth",          "cyberpunk", "from-cyan-400 via-sky-500 to-violet-600",     "ring-cyan-300/60"),
  A("cyber-02", "🧿", "Neon Eye",       "cyberpunk", "from-fuchsia-500 via-pink-500 to-cyan-400",   "ring-fuchsia-300/60"),
  A("cyber-03", "🦾", "Mecha",          "cyberpunk", "from-zinc-300 via-slate-500 to-zinc-800",     "ring-zinc-300/60"),
  A("cyber-04", "🕶️", "Runner",         "cyberpunk", "from-rose-500 via-fuchsia-600 to-violet-700", "ring-rose-300/60"),
  A("cyber-05", "🧨", "Hacker",         "cyberpunk", "from-lime-300 via-emerald-500 to-cyan-500",   "ring-lime-300/60", { level: 6 }),
  A("cyber-06", "🛰️", "Net Ghost",      "cyberpunk", "from-violet-500 via-fuchsia-600 to-pink-600", "ring-violet-400/70", { level: 12 }),
  A("cyber-07", "⚡", "Overdrive",       "cyberpunk", "from-yellow-300 via-pink-500 to-violet-700", "ring-pink-300/70", { streak: 30 }),
  A("cyber-08", "👁️‍🗨️", "Cypher",      "cyberpunk", "from-cyan-300 via-violet-600 to-fuchsia-700","ring-cyan-300/70", { premium: true }),
];

export function getAvatarById(id: string): Avatar {
  return AVATARS.find((a) => a.id === id) ?? AVATARS[0];
}

export type UnlockContext = {
  level: number;
  streak: number;
  weeklyPosition: number | null; // null = não rankeado
  isPremium: boolean;
};

export function isAvatarUnlocked(avatar: Avatar, ctx: UnlockContext): boolean {
  const u = avatar.unlock;
  if (!u) return true;
  if (u.level && ctx.level < u.level) return false;
  if (u.streak && ctx.streak < u.streak) return false;
  if (u.weeklyTop && (ctx.weeklyPosition === null || ctx.weeklyPosition > u.weeklyTop)) return false;
  if (u.premium && !ctx.isPremium) return false;
  return true;
}

export function unlockHint(avatar: Avatar): string | null {
  const u = avatar.unlock;
  if (!u) return null;
  const parts: string[] = [];
  if (u.level) parts.push(`Nível ${u.level}`);
  if (u.streak) parts.push(`Streak ${u.streak}d`);
  if (u.weeklyTop) parts.push(`Top ${u.weeklyTop} semanal`);
  if (u.premium) parts.push("Premium");
  return parts.join(" · ");
}
