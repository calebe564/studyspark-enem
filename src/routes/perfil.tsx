import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  Crown, Flame, Trophy, Star, Zap, Target, BookOpen, Sparkles, Edit3,
  Share2, Check, Lock, TrendingUp, Award, Medal, Calendar, ChevronRight,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { useTheme, type ThemeMode } from "@/hooks/useTheme";
import { Sun, Moon, Monitor } from "lucide-react";
import { AccountDangerZone } from "@/components/AccountDangerZone";

function AppearanceSettings() {
  const { theme, setTheme } = useTheme();
  const options: { value: ThemeMode; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { value: "light", label: "Claro", icon: Sun },
    { value: "dark", label: "Escuro", icon: Moon },
    { value: "system", label: "Seguir o sistema", icon: Monitor },
  ];
  return (
    <section className="mt-6 bg-card border border-border rounded-2xl p-5">
      <div className="flex items-center gap-2 mb-1">
        <h2 className="text-lg font-display font-bold">Aparência</h2>
      </div>
      <p className="text-sm text-muted-foreground mb-4">
        Escolha o tema da plataforma. A preferência é salva automaticamente.
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {options.map(({ value, label, icon: Icon }) => {
          const active = theme === value;
          return (
            <button
              key={value}
              type="button"
              onClick={() => setTheme(value)}
              className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-left transition-colors ${
                active
                  ? "border-primary bg-primary/10 text-foreground"
                  : "border-border bg-background hover:bg-muted text-foreground"
              }`}
              aria-pressed={active}
            >
              <Icon className="w-5 h-5" />
              <span className="font-medium">{label}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

export const Route = createFileRoute("/perfil")({
  head: () => ({
    meta: [
      { title: "Meu Perfil - PROVAZ" },
      { name: "description", content: "Avatar, nível, badges, títulos e molduras. Mostre sua jornada." },
      { property: "og:title", content: "Meu Perfil - PROVAZ" },
      { property: "og:description", content: "Perfil gamificado de estudante." },
    ],
  }),
  component: PerfilPage,
});

const FRAMES = [
  { id: "default", name: "Clássica",  gradient: "from-zinc-600 to-zinc-800",                ring: false },
  { id: "neon",    name: "Neon",      gradient: "from-fuchsia-500 via-violet-500 to-cyan-400", ring: true },
  { id: "aurora",  name: "Aurora",    gradient: "from-emerald-400 via-cyan-400 to-violet-500",ring: true },
  { id: "gold",    name: "Imperador", gradient: "from-amber-300 via-amber-500 to-rose-500",   ring: true, locked: 4000 },
];

const TITLES = [
  { id: "novato",     name: "Novato",          unlock: 0,    color: "text-zinc-400" },
  { id: "dedicado",   name: "Dedicado",        unlock: 500,  color: "text-sky-400" },
  { id: "estrategista",name: "Estrategista",   unlock: 1500, color: "text-emerald-400" },
  { id: "maratonista",name: "Maratonista",     unlock: 2500, color: "text-fuchsia-400" },
  { id: "lendario",   name: "Lendário",        unlock: 5000, color: "text-amber-400" },
];

const BADGES = [
  { id: "b1", name: "Primeiros passos", desc: "Completou diagnóstico", icon: Star,    color: "text-sky-400",     unlocked: true },
  { id: "b2", name: "Maratona 7 dias",  desc: "7 dias seguidos",        icon: Flame,   color: "text-orange-400",  unlocked: true },
  { id: "b3", name: "Mestre Mat.",      desc: "100 questões mat.",     icon: Target,  color: "text-emerald-400", unlocked: true },
  { id: "b4", name: "Top 100 nacional", desc: "Top 100 do ranking",    icon: Trophy,  color: "text-amber-400",   unlocked: true },
  { id: "b5", name: "Redator nota mil", desc: "Redação 1000",          icon: Award,   color: "text-fuchsia-400", unlocked: false },
  { id: "b6", name: "Imortal",          desc: "Streak de 100 dias",    icon: Crown,   color: "text-violet-400",  unlocked: false },
  { id: "b7", name: "Velocidade",       desc: "200 questões em 1 dia", icon: Zap,     color: "text-yellow-400",  unlocked: true },
  { id: "b8", name: "Sábio",            desc: "1000 horas estudadas",  icon: BookOpen,color: "text-cyan-400",    unlocked: false },
];

const RANKING = [
  { pos: 12, name: "Você",      xp: 1240, you: true },
  { pos: 11, name: "Mariana C.",xp: 1284 },
  { pos: 10, name: "Lucas T.",  xp: 1310 },
  { pos: 1,  name: "Rafael M.", xp: 4820 },
  { pos: 2,  name: "Ana P.",    xp: 4615 },
  { pos: 3,  name: "Carlos H.", xp: 4380 },
];

const ACTIVITY = [
  { day: "Seg", value: 72 }, { day: "Ter", value: 45 }, { day: "Qua", value: 90 },
  { day: "Qui", value: 60 }, { day: "Sex", value: 84 }, { day: "Sáb", value: 30 },
  { day: "Dom", value: 58 },
];

const STORAGE = "bomestudo:profile:v1";
type Profile = {
  name: string;
  bio: string;
  initials: string;
  frame: string;
  title: string;
  xp: number;
  level: number;
  streak: number;
  questions: number;
  hours: number;
};
const DEFAULT: Profile = {
  name: "Estudante Bom",
  bio: "Rumo aos 900+ no ENEM. 📚",
  initials: "EB",
  frame: "neon",
  title: "estrategista",
  xp: 1240,
  level: 7,
  streak: 14,
  questions: 612,
  hours: 87,
};

function load(): Profile {
  try { return { ...DEFAULT, ...JSON.parse(localStorage.getItem(STORAGE) || "") }; }
  catch { return DEFAULT; }
}

function Avatar({ frameId, initials, size = 120 }: { frameId: string; initials: string; size?: number }) {
  const frame = FRAMES.find(f => f.id === frameId) || FRAMES[0];
  return (
    <div className={`relative rounded-full p-[3px] bg-gradient-to-br ${frame.gradient} ${frame.ring ? "shadow-[0_0_30px_-4px_rgba(168,85,247,0.5)]" : ""}`}
         style={{ width: size, height: size }}>
      <div className="w-full h-full rounded-full bg-zinc-950 flex items-center justify-center overflow-hidden">
        <div className="w-full h-full rounded-full bg-gradient-to-br from-fuchsia-600 via-violet-700 to-sky-700 flex items-center justify-center text-white font-display font-bold"
             style={{ fontSize: size * 0.36 }}>
          {initials}
        </div>
      </div>
    </div>
  );
}

function PerfilPage() {
  const [profile, setProfile] = useState<Profile>(DEFAULT);
  const [editing, setEditing] = useState(false);

  useEffect(() => { setProfile(load()); }, []);
  function save(p: Profile) { setProfile(p); localStorage.setItem(STORAGE, JSON.stringify(p)); }

  const xpToNext = 2000;
  const xpProgress = Math.min(100, (profile.xp % xpToNext) / xpToNext * 100);
  const currentTitle = TITLES.find(t => t.id === profile.title) || TITLES[0];
  const unlockedBadges = BADGES.filter(b => b.unlocked).length;

  const ranked = useMemo(() => [...RANKING].sort((a, b) => a.pos - b.pos), []);

  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      {/* Cover / banner */}
      <div className="relative h-48 sm:h-60 overflow-hidden border-b border-border">
        <div className="absolute inset-0 bg-gradient-to-br from-fuchsia-600/40 via-violet-600/30 to-sky-500/40" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(255,255,255,0.15),transparent_50%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_80%_80%,rgba(251,191,36,0.2),transparent_50%)]" />
        {/* dots pattern */}
        <div className="absolute inset-0 opacity-30" style={{ backgroundImage: "radial-gradient(circle, rgba(255,255,255,0.15) 1px, transparent 1px)", backgroundSize: "24px 24px" }} />
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 -mt-20 relative">
        {/* Header card */}
        <div className="bg-card border border-border rounded-3xl p-6 shadow-xl">
          <div className="flex flex-wrap items-start gap-6">
            <div className="relative">
              <Avatar frameId={profile.frame} initials={profile.initials} size={120} />
              <div className="absolute -bottom-1 -right-1 px-2.5 py-1 rounded-full bg-gradient-to-r from-amber-400 to-orange-500 text-white text-xs font-display font-black shadow-lg">
                Lv. {profile.level}
              </div>
            </div>

            <div className="flex-1 min-w-[240px]">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl sm:text-3xl font-display font-bold">{profile.name}</h1>
                <span className={`text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded ${currentTitle.color} bg-current/10 border border-current/30`} style={{ background: "rgba(255,255,255,0.04)" }}>
                  {currentTitle.name}
                </span>
                <Badge variant="secondary" className="gap-1"><Sparkles className="w-3 h-3" /> Premium</Badge>
              </div>
              <p className="text-sm text-muted-foreground mt-1">{profile.bio}</p>

              {/* Stats row */}
              <div className="flex flex-wrap gap-4 mt-4">
                <div className="flex items-center gap-2 text-sm">
                  <Flame className="w-4 h-4 text-orange-500" />
                  <span><b className="font-bold">{profile.streak}</b> <span className="text-muted-foreground">dias streak</span></span>
                </div>
                <div className="flex items-center gap-2 text-sm">
                  <Target className="w-4 h-4 text-emerald-500" />
                  <span><b className="font-bold">{profile.questions}</b> <span className="text-muted-foreground">questões</span></span>
                </div>
                <div className="flex items-center gap-2 text-sm">
                  <Calendar className="w-4 h-4 text-sky-500" />
                  <span><b className="font-bold">{profile.hours}h</b> <span className="text-muted-foreground">estudadas</span></span>
                </div>
                <div className="flex items-center gap-2 text-sm">
                  <Trophy className="w-4 h-4 text-amber-500" />
                  <span><b className="font-bold">#12</b> <span className="text-muted-foreground">ranking</span></span>
                </div>
              </div>
            </div>

            <div className="flex gap-2 flex-wrap">
              <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
                <Edit3 className="w-4 h-4 mr-1" /> Editar
              </Button>
              <Button asChild variant="outline" size="sm" className="border-fuchsia-500/40 text-fuchsia-300 hover:bg-fuchsia-500/10">
                <Link to="/avatares"><Sparkles className="w-4 h-4 mr-1" /> Trocar avatar</Link>
              </Button>
              <Button size="sm" className="bg-gradient-cta">
                <Share2 className="w-4 h-4 mr-1" /> Compartilhar
              </Button>
            </div>
          </div>

          {/* XP bar */}
          <div className="mt-6 pt-5 border-t border-border">
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="font-medium flex items-center gap-1.5"><TrendingUp className="w-3.5 h-3.5 text-primary" /> Próximo nível</span>
              <span className="text-muted-foreground tabular-nums">{profile.xp % xpToNext} / {xpToNext} XP</span>
            </div>
            <div className="h-2.5 bg-muted rounded-full overflow-hidden">
              <div className="h-full bg-gradient-to-r from-fuchsia-500 via-violet-500 to-sky-400 transition-all" style={{ width: `${xpProgress}%` }} />
            </div>
          </div>
        </div>

        {/* Aparência - Configurações de tema */}
        <AppearanceSettings />

        {/* Grid */}
        <div className="grid lg:grid-cols-[1fr_360px] gap-6 mt-6 pb-12">
          {/* LEFT */}
          <div className="space-y-6 min-w-0">
            {/* Frames showcase */}
            <section className="bg-card border border-border rounded-2xl p-5">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-display font-bold flex items-center gap-2"><Crown className="w-4 h-4 text-amber-500" /> Molduras</h2>
                <Link to="/recompensas" className="text-xs text-primary flex items-center gap-1 hover:underline">Ver loja <ChevronRight className="w-3 h-3" /></Link>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {FRAMES.map(f => {
                  const locked = f.locked && profile.xp < f.locked;
                  const active = profile.frame === f.id;
                  return (
                    <button key={f.id} disabled={!!locked}
                      onClick={() => save({ ...profile, frame: f.id })}
                      className={`p-3 rounded-xl border text-center transition-all ${
                        active ? "border-primary ring-2 ring-primary/30 bg-primary/5" : "border-border hover:border-foreground/30"
                      } ${locked ? "opacity-50 cursor-not-allowed" : ""}`}>
                      <div className="flex justify-center mb-2">
                        <Avatar frameId={f.id} initials={profile.initials} size={64} />
                      </div>
                      <div className="text-xs font-medium">{f.name}</div>
                      {active && <div className="text-[10px] text-primary font-bold mt-0.5 flex items-center justify-center gap-1"><Check className="w-3 h-3" /> Ativa</div>}
                      {locked && <div className="text-[10px] text-muted-foreground mt-0.5 flex items-center justify-center gap-1"><Lock className="w-3 h-3" /> {f.locked} XP</div>}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Titles */}
            <section className="bg-card border border-border rounded-2xl p-5">
              <h2 className="font-display font-bold mb-4 flex items-center gap-2"><Medal className="w-4 h-4 text-fuchsia-500" /> Títulos</h2>
              <div className="grid sm:grid-cols-2 gap-2">
                {TITLES.map(t => {
                  const locked = profile.xp < t.unlock;
                  const active = profile.title === t.id;
                  return (
                    <button key={t.id} disabled={locked}
                      onClick={() => save({ ...profile, title: t.id })}
                      className={`p-3 rounded-xl border flex items-center justify-between transition-all ${
                        active ? "border-primary ring-2 ring-primary/30 bg-primary/5" : "border-border hover:border-foreground/30"
                      } ${locked ? "opacity-50 cursor-not-allowed" : ""}`}>
                      <div className="text-left">
                        <div className={`text-sm font-bold uppercase tracking-wide ${t.color}`}>{t.name}</div>
                        <div className="text-[11px] text-muted-foreground">{t.unlock === 0 ? "Disponível" : `${t.unlock} XP`}</div>
                      </div>
                      {active ? <Check className="w-4 h-4 text-primary" /> : locked ? <Lock className="w-4 h-4 text-muted-foreground" /> : null}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Badges */}
            <section className="bg-card border border-border rounded-2xl p-5">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-display font-bold flex items-center gap-2"><Award className="w-4 h-4 text-amber-500" /> Conquistas <span className="text-xs text-muted-foreground font-normal">{unlockedBadges}/{BADGES.length}</span></h2>
                <Link to="/conquistas" className="text-xs text-primary flex items-center gap-1 hover:underline">Ver todas <ChevronRight className="w-3 h-3" /></Link>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {BADGES.map(b => {
                  const Icon = b.icon;
                  return (
                    <div key={b.id} className={`p-3 rounded-xl border text-center ${b.unlocked ? "border-border bg-card" : "border-dashed border-border opacity-50"}`}>
                      <div className={`w-12 h-12 mx-auto rounded-full bg-gradient-to-br from-zinc-800 to-zinc-900 ring-2 ring-zinc-800 flex items-center justify-center mb-2 ${b.unlocked ? "" : "grayscale"}`}>
                        {b.unlocked ? <Icon className={`w-6 h-6 ${b.color}`} /> : <Lock className="w-5 h-5 text-zinc-600" />}
                      </div>
                      <div className="text-xs font-bold leading-tight">{b.name}</div>
                      <div className="text-[10px] text-muted-foreground mt-0.5">{b.desc}</div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Activity */}
            <section className="bg-card border border-border rounded-2xl p-5">
              <h2 className="font-display font-bold mb-4 flex items-center gap-2"><Zap className="w-4 h-4 text-yellow-500" /> Atividade da semana</h2>
              <div className="flex items-end justify-between gap-2 h-32">
                {ACTIVITY.map(a => (
                  <div key={a.day} className="flex-1 flex flex-col items-center gap-1.5">
                    <div className="w-full bg-muted rounded-md overflow-hidden flex items-end" style={{ height: "100%" }}>
                      <div className="w-full bg-gradient-to-t from-fuchsia-500 to-violet-400 rounded-md transition-all" style={{ height: `${a.value}%` }} />
                    </div>
                    <span className="text-[10px] text-muted-foreground font-medium">{a.day}</span>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* RIGHT */}
          <aside className="space-y-6">
            {/* Ranking card */}
            <div className="bg-gradient-to-br from-fuchsia-600/10 via-violet-600/10 to-sky-500/10 border border-border rounded-2xl p-5">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-display font-bold flex items-center gap-2"><Trophy className="w-4 h-4 text-amber-500" /> Ranking</h2>
                <Link to="/ranking" className="text-xs text-primary hover:underline">Ver tudo</Link>
              </div>

              {/* Top 3 podium */}
              <div className="flex items-end justify-center gap-3 mb-4">
                {[2, 1, 3].map(pos => {
                  const u = ranked.find(r => r.pos === pos);
                  if (!u) return null;
                  const heights = { 1: "h-20", 2: "h-14", 3: "h-12" } as const;
                  const colors = { 1: "from-amber-300 to-amber-500", 2: "from-zinc-300 to-zinc-500", 3: "from-orange-400 to-orange-600" } as const;
                  return (
                    <div key={pos} className="flex-1 flex flex-col items-center">
                      <div className={`w-10 h-10 rounded-full bg-gradient-to-br ${colors[pos as 1|2|3]} flex items-center justify-center text-white text-xs font-bold mb-1`}>
                        {u.name.split(" ").map(n => n[0]).join("")}
                      </div>
                      <div className="text-[10px] font-medium truncate w-full text-center">{u.name.split(" ")[0]}</div>
                      <div className="text-[10px] text-muted-foreground tabular-nums">{u.xp} XP</div>
                      <div className={`w-full mt-1 ${heights[pos as 1|2|3]} bg-gradient-to-t ${colors[pos as 1|2|3]} rounded-t-md flex items-start justify-center pt-1`}>
                        <span className="text-white text-xs font-black">{pos}</span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Around me */}
              <div className="space-y-1 pt-3 border-t border-border">
                <div className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider mb-1">Sua posição</div>
                {ranked.filter(r => r.pos >= 10 && r.pos <= 12).map(r => (
                  <div key={r.pos} className={`flex items-center gap-3 p-2 rounded-lg ${r.you ? "bg-primary/10 ring-1 ring-primary/30" : ""}`}>
                    <span className="text-xs font-bold text-muted-foreground w-6 tabular-nums">#{r.pos}</span>
                    <div className="w-7 h-7 rounded-full bg-gradient-to-br from-fuchsia-500 to-violet-600 flex items-center justify-center text-white text-[10px] font-bold">
                      {r.name.split(" ").map(n => n[0]).join("")}
                    </div>
                    <span className="text-xs font-medium flex-1 truncate">{r.name}</span>
                    <span className="text-xs tabular-nums text-muted-foreground">{r.xp}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Quick links */}
            <div className="bg-card border border-border rounded-2xl p-5">
              <h2 className="font-display font-bold mb-3 text-sm">Acesso rápido</h2>
              <div className="space-y-2">
                <Link to="/recompensas" className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-muted text-sm">
                  <div className="w-8 h-8 rounded-lg bg-amber-500/15 text-amber-500 flex items-center justify-center"><Sparkles className="w-4 h-4" /></div>
                  <span className="flex-1">Loja & itens</span>
                  <ChevronRight className="w-4 h-4 text-muted-foreground" />
                </Link>
                <Link to="/conquistas" className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-muted text-sm">
                  <div className="w-8 h-8 rounded-lg bg-fuchsia-500/15 text-fuchsia-500 flex items-center justify-center"><Award className="w-4 h-4" /></div>
                  <span className="flex-1">Conquistas</span>
                  <ChevronRight className="w-4 h-4 text-muted-foreground" />
                </Link>
                <Link to="/performance" className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-muted text-sm">
                  <div className="w-8 h-8 rounded-lg bg-sky-500/15 text-sky-500 flex items-center justify-center"><TrendingUp className="w-4 h-4" /></div>
                  <span className="flex-1">Performance</span>
                  <ChevronRight className="w-4 h-4 text-muted-foreground" />
                </Link>
              </div>
            </div>
          </aside>
        </div>

        <div className="mt-8">
          <AccountDangerZone />
        </div>
      </div>

      {/* Edit modal */}
      {editing && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setEditing(false)}>
          <div className="bg-card border border-border rounded-2xl max-w-md w-full p-6" onClick={e => e.stopPropagation()}>
            <h2 className="text-xl font-display font-bold mb-4">Editar perfil</h2>
            <div className="space-y-3">
              <div>
                <label className="text-xs font-medium text-muted-foreground">Nome</label>
                <Input maxLength={40} value={profile.name} onChange={e => setProfile({ ...profile, name: e.target.value })} />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Iniciais (2 letras)</label>
                <Input maxLength={2} value={profile.initials} onChange={e => setProfile({ ...profile, initials: e.target.value.toUpperCase() })} />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Bio</label>
                <Input maxLength={120} value={profile.bio} onChange={e => setProfile({ ...profile, bio: e.target.value })} />
              </div>
            </div>
            <div className="flex gap-2 mt-5">
              <Button variant="outline" className="flex-1" onClick={() => { setProfile(load()); setEditing(false); }}>Cancelar</Button>
              <Button className="flex-1 bg-gradient-cta" onClick={() => { save(profile); setEditing(false); }}>Salvar</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
