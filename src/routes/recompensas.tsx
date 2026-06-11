import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  Coins, Sparkles, Lock, Check, Trophy, Flame, Zap, Crown, Star, Gem,
  ShoppingBag, Gift, TrendingUp, Award, X,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export const Route = createFileRoute("/recompensas")({
  head: () => ({
    meta: [
      { title: "Recompensas — Norta Academy" },
      { name: "description", content: "Ganhe moedas, desbloqueie skins, molduras e itens exclusivos estudando." },
      { property: "og:title", content: "Recompensas — Norta Academy" },
      { property: "og:description", content: "Sistema gamificado de moedas, XP e itens desbloqueáveis." },
    ],
  }),
  component: RecompensasPage,
});

type Rarity = "common" | "rare" | "epic" | "legendary";
type Category = "skin" | "frame" | "badge" | "boost" | "theme";

type Item = {
  id: string;
  name: string;
  description: string;
  category: Category;
  rarity: Rarity;
  price: number;          // moedas
  unlockXP?: number;      // XP necessário (opcional)
  preview: { kind: "avatar" | "frame" | "badge" | "boost" | "theme"; render: any };
};

const RARITY: Record<Rarity, { label: string; ring: string; chip: string; glow: string }> = {
  common:    { label: "Comum",     ring: "ring-zinc-400/40",   chip: "bg-zinc-500/15 text-zinc-300",        glow: "" },
  rare:      { label: "Raro",      ring: "ring-sky-400/60",    chip: "bg-sky-500/15 text-sky-400",          glow: "shadow-[0_0_30px_-10px_rgba(56,189,248,0.5)]" },
  epic:      { label: "Épico",     ring: "ring-fuchsia-400/70",chip: "bg-fuchsia-500/15 text-fuchsia-400",  glow: "shadow-[0_0_30px_-8px_rgba(232,121,249,0.6)]" },
  legendary: { label: "Lendário",  ring: "ring-amber-400/80",  chip: "bg-amber-500/15 text-amber-400",      glow: "shadow-[0_0_36px_-6px_rgba(251,191,36,0.7)]" },
};

const CATEGORIES: { key: Category | "all"; label: string; icon: any }[] = [
  { key: "all", label: "Tudo", icon: ShoppingBag },
  { key: "skin", label: "Skins de avatar", icon: Sparkles },
  { key: "frame", label: "Molduras", icon: Crown },
  { key: "badge", label: "Emblemas", icon: Award },
  { key: "boost", label: "Boosts", icon: Zap },
  { key: "theme", label: "Temas", icon: Star },
];

const ITEMS: Item[] = [
  // Skins (avatar)
  { id: "sk1", name: "Avatar Neon",          description: "Iluminação pulsante neon-violeta.", category: "skin", rarity: "rare",     price: 350,  preview: { kind: "avatar", render: { from: "#8b5cf6", to: "#22d3ee", icon: "✦" } } },
  { id: "sk2", name: "Cosmonauta",            description: "Avatar inspirado nas estrelas.",   category: "skin", rarity: "epic",     price: 900,  preview: { kind: "avatar", render: { from: "#0ea5e9", to: "#8b5cf6", icon: "★" } } },
  { id: "sk3", name: "Fênix Dourada",         description: "Edição lendária — apenas top 1%.", category: "skin", rarity: "legendary",price: 2400, unlockXP: 5000, preview: { kind: "avatar", render: { from: "#f59e0b", to: "#ef4444", icon: "✺" } } },
  { id: "sk4", name: "Minimal Mono",          description: "Estética monocromática refinada.", category: "skin", rarity: "common",   price: 120,  preview: { kind: "avatar", render: { from: "#52525b", to: "#a1a1aa", icon: "◆" } } },

  // Frames
  { id: "fr1", name: "Moldura Cromo",         description: "Borda metálica polida.",           category: "frame", rarity: "rare",    price: 280,  preview: { kind: "frame", render: { color: "from-zinc-300 to-zinc-500" } } },
  { id: "fr2", name: "Moldura Aurora",        description: "Gradiente de aurora boreal.",      category: "frame", rarity: "epic",    price: 750,  preview: { kind: "frame", render: { color: "from-emerald-400 via-cyan-400 to-violet-500" } } },
  { id: "fr3", name: "Moldura Imperador",     description: "Reservada para mestres.",          category: "frame", rarity: "legendary",price: 2000, unlockXP: 4000, preview: { kind: "frame", render: { color: "from-amber-300 via-amber-500 to-rose-500" } } },

  // Badges
  { id: "bd1", name: "Selo Maratonista",      description: "30 dias de streak.",                category: "badge", rarity: "rare",    price: 200,  preview: { kind: "badge", render: { icon: Flame, color: "text-orange-400" } } },
  { id: "bd2", name: "Selo Mestre",           description: "1000 questões respondidas.",        category: "badge", rarity: "epic",    price: 600,  preview: { kind: "badge", render: { icon: Trophy, color: "text-amber-400" } } },
  { id: "bd3", name: "Selo Imortal",          description: "Top 10 nacional.",                  category: "badge", rarity: "legendary",price: 1800, unlockXP: 3000, preview: { kind: "badge", render: { icon: Crown, color: "text-fuchsia-400" } } },

  // Boosts
  { id: "bo1", name: "Boost XP 2x (24h)",     description: "Dobre o XP por 24 horas.",          category: "boost", rarity: "rare",    price: 300,  preview: { kind: "boost", render: { mult: "2x", color: "from-sky-500 to-cyan-400" } } },
  { id: "bo2", name: "Boost XP 3x (48h)",     description: "Triplica o XP por 2 dias.",         category: "boost", rarity: "epic",    price: 800,  preview: { kind: "boost", render: { mult: "3x", color: "from-fuchsia-500 to-pink-400" } } },
  { id: "bo3", name: "Streak Shield",         description: "Protege seu streak por 1 dia.",     category: "boost", rarity: "common",  price: 150,  preview: { kind: "boost", render: { mult: "🛡", color: "from-emerald-500 to-teal-400" } } },

  // Themes
  { id: "th1", name: "Tema Midnight",         description: "Modo escuro premium.",              category: "theme", rarity: "rare",    price: 400,  preview: { kind: "theme", render: { colors: ["#0f172a", "#6366f1", "#a78bfa"] } } },
  { id: "th2", name: "Tema Sunset",           description: "Quente e motivador.",               category: "theme", rarity: "epic",    price: 700,  preview: { kind: "theme", render: { colors: ["#7c2d12", "#f97316", "#fbbf24"] } } },
  { id: "th3", name: "Tema Carbon Pro",       description: "Limpo, técnico, premium.",          category: "theme", rarity: "legendary",price: 1500, unlockXP: 2500, preview: { kind: "theme", render: { colors: ["#0a0a0a", "#71717a", "#fafafa"] } } },
];

const STORAGE = "bomestudo:rewards:v1";
type Wallet = { coins: number; xp: number; level: number; owned: string[]; equipped: Partial<Record<Category, string>> };
const DEFAULT_WALLET: Wallet = { coins: 850, xp: 1240, level: 7, owned: ["sk4"], equipped: { skin: "sk4" } };

const XP_REWARDS = [
  { xp: 500,  reward: "100 moedas",         icon: Coins,  done: true },
  { xp: 1000, reward: "Avatar Neon",        icon: Sparkles, done: true },
  { xp: 2000, reward: "Boost XP 2x (24h)",  icon: Zap,    done: false, current: true },
  { xp: 3500, reward: "Moldura Aurora",     icon: Crown,  done: false },
  { xp: 5000, reward: "Fênix Dourada",      icon: Trophy, done: false },
];

function loadWallet(): Wallet {
  try {
    const w = JSON.parse(localStorage.getItem(STORAGE) || "");
    return { ...DEFAULT_WALLET, ...w };
  } catch { return DEFAULT_WALLET; }
}
function saveWallet(w: Wallet) { localStorage.setItem(STORAGE, JSON.stringify(w)); }

function ItemPreview({ item }: { item: Item }) {
  const p = item.preview;
  if (p.kind === "avatar") {
    return (
      <div className="w-full aspect-square rounded-xl flex items-center justify-center text-5xl text-white font-bold relative overflow-hidden"
           style={{ background: `linear-gradient(135deg, ${p.render.from}, ${p.render.to})` }}>
        <span className="drop-shadow-lg">{p.render.icon}</span>
        <div className="absolute inset-0 bg-gradient-to-tr from-white/0 via-white/10 to-white/30 pointer-events-none" />
      </div>
    );
  }
  if (p.kind === "frame") {
    return (
      <div className="w-full aspect-square rounded-xl p-2 bg-zinc-900 flex items-center justify-center">
        <div className={`w-full h-full rounded-lg p-[3px] bg-gradient-to-br ${p.render.color}`}>
          <div className="w-full h-full rounded-md bg-zinc-900 flex items-center justify-center">
            <div className="w-14 h-14 rounded-full bg-gradient-to-br from-zinc-700 to-zinc-800" />
          </div>
        </div>
      </div>
    );
  }
  if (p.kind === "badge") {
    const Icon = p.render.icon;
    return (
      <div className="w-full aspect-square rounded-xl bg-gradient-to-br from-zinc-900 to-zinc-950 flex items-center justify-center">
        <div className="w-20 h-20 rounded-full bg-zinc-900 ring-4 ring-zinc-800 flex items-center justify-center">
          <Icon className={`w-10 h-10 ${p.render.color}`} />
        </div>
      </div>
    );
  }
  if (p.kind === "boost") {
    return (
      <div className={`w-full aspect-square rounded-xl bg-gradient-to-br ${p.render.color} flex items-center justify-center`}>
        <span className="text-5xl font-black text-white drop-shadow-lg">{p.render.mult}</span>
      </div>
    );
  }
  // theme
  return (
    <div className="w-full aspect-square rounded-xl overflow-hidden flex">
      {p.render.colors.map((c: string, i: number) => (
        <div key={i} className="flex-1" style={{ background: c }} />
      ))}
    </div>
  );
}

function RecompensasPage() {
  const [wallet, setWallet] = useState<Wallet>(DEFAULT_WALLET);
  const [cat, setCat] = useState<Category | "all">("all");
  const [rarity, setRarity] = useState<Rarity | "all">("all");
  const [selected, setSelected] = useState<Item | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => { setWallet(loadWallet()); }, []);
  useEffect(() => { saveWallet(wallet); }, [wallet]);

  const filtered = useMemo(() => {
    return ITEMS.filter(i => (cat === "all" || i.category === cat) && (rarity === "all" || i.rarity === rarity));
  }, [cat, rarity]);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 2400);
  }

  function buy(item: Item) {
    if (wallet.owned.includes(item.id)) return;
    if (item.unlockXP && wallet.xp < item.unlockXP) {
      showToast(`Atinja ${item.unlockXP} XP para desbloquear`);
      return;
    }
    if (wallet.coins < item.price) {
      showToast("Moedas insuficientes — continue estudando!");
      return;
    }
    setWallet(w => ({ ...w, coins: w.coins - item.price, owned: [...w.owned, item.id] }));
    showToast(`✨ ${item.name} desbloqueado!`);
    setSelected(null);
  }

  function equip(item: Item) {
    setWallet(w => ({ ...w, equipped: { ...w.equipped, [item.category]: item.id } }));
    showToast(`${item.name} equipado`);
  }

  const xpToNextLevel = 2000;
  const xpProgress = Math.min(100, (wallet.xp % xpToNextLevel) / xpToNextLevel * 100);

  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      {/* Hero / wallet */}
      <div className="relative overflow-hidden border-b border-border">
        <div className="absolute inset-0 bg-gradient-to-br from-amber-500/10 via-fuchsia-500/10 to-violet-500/10" />
        <div className="absolute -top-24 -right-24 w-96 h-96 bg-amber-500/20 rounded-full blur-3xl" />
        <div className="absolute -bottom-24 -left-24 w-96 h-96 bg-fuchsia-500/20 rounded-full blur-3xl" />

        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 py-10">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <Badge variant="secondary" className="gap-1.5 mb-3"><Gift className="w-3 h-3" /> Loja & Recompensas</Badge>
              <h1 className="text-3xl sm:text-5xl font-display font-bold tracking-tight">
                Estude. Desbloqueie. <span className="text-gradient">Brilhe.</span>
              </h1>
              <p className="text-muted-foreground mt-2 max-w-xl">Ganhe moedas e XP estudando, e troque por skins, molduras, emblemas e boosts exclusivos.</p>
            </div>

            <div className="flex flex-wrap gap-3">
              {/* Coins */}
              <div className="px-5 py-3 rounded-2xl bg-card border border-border flex items-center gap-3 shadow-sm">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center shadow-lg shadow-amber-500/30">
                  <Coins className="w-5 h-5 text-white" />
                </div>
                <div>
                  <div className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider">Moedas</div>
                  <div className="text-xl font-display font-bold tabular-nums">{wallet.coins.toLocaleString("pt-BR")}</div>
                </div>
              </div>
              {/* Level */}
              <div className="px-5 py-3 rounded-2xl bg-card border border-border flex items-center gap-3 shadow-sm">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-fuchsia-500 to-violet-600 flex items-center justify-center shadow-lg shadow-fuchsia-500/30">
                  <Gem className="w-5 h-5 text-white" />
                </div>
                <div>
                  <div className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider">Nível {wallet.level}</div>
                  <div className="text-xl font-display font-bold tabular-nums">{wallet.xp} XP</div>
                </div>
              </div>
            </div>
          </div>

          {/* XP Progress */}
          <div className="mt-6 bg-card/60 backdrop-blur border border-border rounded-2xl p-5">
            <div className="flex items-center justify-between mb-2 text-xs">
              <span className="font-medium flex items-center gap-1.5"><TrendingUp className="w-3.5 h-3.5 text-primary" /> Próximo nível</span>
              <span className="text-muted-foreground tabular-nums">{wallet.xp % xpToNextLevel} / {xpToNextLevel} XP</span>
            </div>
            <div className="h-2.5 bg-muted rounded-full overflow-hidden">
              <div className="h-full bg-gradient-to-r from-fuchsia-500 via-violet-500 to-sky-400 transition-all" style={{ width: `${xpProgress}%` }} />
            </div>

            {/* XP rewards roadmap */}
            <div className="mt-5 grid grid-cols-2 sm:grid-cols-5 gap-3">
              {XP_REWARDS.map((r, i) => {
                const Icon = r.icon;
                const reached = wallet.xp >= r.xp;
                return (
                  <div key={i} className={`p-3 rounded-xl border text-center transition-all ${
                    reached ? "border-emerald-500/40 bg-emerald-500/5" : r.current ? "border-primary/50 bg-primary/5 ring-2 ring-primary/30" : "border-border bg-card"
                  }`}>
                    <div className={`w-9 h-9 mx-auto rounded-lg flex items-center justify-center mb-1.5 ${
                      reached ? "bg-emerald-500/20 text-emerald-500" : r.current ? "bg-primary/20 text-primary" : "bg-muted text-muted-foreground"
                    }`}>
                      {reached ? <Check className="w-4 h-4" /> : <Icon className="w-4 h-4" />}
                    </div>
                    <div className="text-[10px] uppercase font-bold tracking-wide text-muted-foreground">{r.xp} XP</div>
                    <div className="text-xs font-medium mt-0.5 line-clamp-1">{r.reward}</div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2 mb-6">
          {CATEGORIES.map(c => {
            const Icon = c.icon;
            const active = cat === c.key;
            return (
              <button key={c.key} onClick={() => setCat(c.key)}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-medium border transition-all ${
                  active ? "bg-foreground text-background border-foreground" : "bg-card border-border hover:border-foreground/40"
                }`}>
                <Icon className="w-3.5 h-3.5" /> {c.label}
              </button>
            );
          })}
          <div className="ml-auto flex items-center gap-1.5">
            <span className="text-xs text-muted-foreground mr-1">Raridade:</span>
            {(["all","common","rare","epic","legendary"] as const).map(r => (
              <button key={r} onClick={() => setRarity(r)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-all ${
                  rarity === r ? "bg-foreground text-background border-foreground" : "bg-card border-border hover:border-foreground/40"
                }`}>
                {r === "all" ? "Tudo" : RARITY[r].label}
              </button>
            ))}
          </div>
        </div>

        {/* Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {filtered.map(item => {
            const owned = wallet.owned.includes(item.id);
            const equipped = wallet.equipped[item.category] === item.id;
            const locked = item.unlockXP && wallet.xp < item.unlockXP;
            const r = RARITY[item.rarity];
            return (
              <button key={item.id} onClick={() => setSelected(item)}
                className={`group text-left p-3 rounded-2xl bg-card border border-border hover:border-foreground/30 transition-all relative overflow-hidden ${r.glow}`}>
                {/* Rarity ring */}
                <div className={`absolute inset-0 rounded-2xl ring-1 ${r.ring} pointer-events-none`} />

                <div className="relative">
                  <ItemPreview item={item} />
                  {locked && !owned && (
                    <div className="absolute inset-0 bg-black/60 rounded-xl flex flex-col items-center justify-center text-white">
                      <Lock className="w-6 h-6 mb-1" />
                      <span className="text-[10px] font-bold">{item.unlockXP} XP</span>
                    </div>
                  )}
                  {equipped && (
                    <div className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-emerald-500 text-white text-[10px] font-bold flex items-center gap-1">
                      <Check className="w-3 h-3" /> Equipado
                    </div>
                  )}
                </div>

                <div className="mt-3">
                  <div className="flex items-center gap-1.5 mb-1">
                    <span className={`text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded ${r.chip}`}>{r.label}</span>
                  </div>
                  <h3 className="text-sm font-bold leading-snug line-clamp-1">{item.name}</h3>
                  <p className="text-[11px] text-muted-foreground line-clamp-1 mt-0.5">{item.description}</p>

                  <div className="mt-2.5 flex items-center justify-between">
                    {owned ? (
                      <span className="text-[11px] font-bold text-emerald-500 flex items-center gap-1"><Check className="w-3 h-3" /> Seu</span>
                    ) : (
                      <span className="text-sm font-display font-bold flex items-center gap-1 text-amber-500">
                        <Coins className="w-3.5 h-3.5" /> {item.price}
                      </span>
                    )}
                    <span className="text-[11px] text-primary opacity-0 group-hover:opacity-100 transition-opacity">Ver →</span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Detail modal */}
      {selected && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in" onClick={() => setSelected(null)}>
          <div className="bg-card border border-border rounded-2xl max-w-md w-full p-6 relative animate-in zoom-in-95" onClick={e => e.stopPropagation()}>
            <button onClick={() => setSelected(null)} className="absolute top-3 right-3 p-1.5 hover:bg-muted rounded-lg">
              <X className="w-4 h-4" />
            </button>

            <div className="w-48 h-48 mx-auto"><ItemPreview item={selected} /></div>

            <div className="text-center mt-4">
              <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded ${RARITY[selected.rarity].chip}`}>
                {RARITY[selected.rarity].label}
              </span>
              <h2 className="text-xl font-display font-bold mt-2">{selected.name}</h2>
              <p className="text-sm text-muted-foreground mt-1">{selected.description}</p>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3 text-center">
              <div className="p-3 rounded-xl bg-muted/50">
                <div className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider">Preço</div>
                <div className="text-base font-bold flex items-center justify-center gap-1 text-amber-500"><Coins className="w-4 h-4" /> {selected.price}</div>
              </div>
              <div className="p-3 rounded-xl bg-muted/50">
                <div className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider">Requisito</div>
                <div className="text-base font-bold">{selected.unlockXP ? `${selected.unlockXP} XP` : "Nenhum"}</div>
              </div>
            </div>

            <div className="mt-5">
              {wallet.owned.includes(selected.id) ? (
                wallet.equipped[selected.category] === selected.id ? (
                  <Button disabled className="w-full">Equipado</Button>
                ) : (
                  <Button onClick={() => equip(selected)} className="w-full bg-gradient-to-r from-fuchsia-500 to-violet-600">
                    Equipar
                  </Button>
                )
              ) : (
                <Button onClick={() => buy(selected)} className="w-full bg-gradient-to-r from-amber-500 to-orange-500">
                  <Coins className="w-4 h-4 mr-2" /> Resgatar por {selected.price}
                </Button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-5 py-3 rounded-full bg-foreground text-background text-sm font-medium shadow-2xl animate-in slide-in-from-bottom-4">
          {toast}
        </div>
      )}
    </div>
  );
}
