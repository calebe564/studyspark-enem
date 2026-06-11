import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Radio, Calendar, Trophy, Zap, Users, Bell, Send, Flame, Clock,
  ChevronRight, Play, Sparkles, Target, Crown, BellRing, MapPin,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/eventos")({
  head: () => ({
    meta: [
      { title: "Eventos ao Vivo — Norta Academy" },
      { name: "description", content: "Revisões ao vivo, desafios semanais e o Sprint ENEM. Estude junto." },
      { property: "og:title", content: "Eventos ao Vivo — Norta Academy" },
      { property: "og:description", content: "Engajamento coletivo: lives, desafios e ranking em tempo real." },
    ],
  }),
  component: EventosPage,
});

type EventKind = "live" | "challenge" | "sprint" | "workshop";

type EventItem = {
  id: string;
  kind: EventKind;
  title: string;
  subject: string;
  host: string;
  startsAt: number; // ms
  durationMin: number;
  participants: number;
  capacity?: number;
  xp: number;
  cover: string; // gradient classes
  status: "live" | "upcoming" | "ended";
  joined?: boolean;
  notify?: boolean;
};

const now = Date.now();
const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

const INITIAL_EVENTS: EventItem[] = [
  { id: "e1", kind: "live", title: "Revisão ao vivo: Função Quadrática", subject: "Matemática", host: "Profa. Helena", startsAt: now - 12 * MIN, durationMin: 75, participants: 1842, xp: 80, cover: "from-fuchsia-600 via-violet-600 to-sky-500", status: "live", joined: true },
  { id: "e2", kind: "live", title: "Aula aberta: Entropia e Termodinâmica", subject: "Física", host: "Prof. Marcos", startsAt: now + 2 * HOUR, durationMin: 60, participants: 612, xp: 60, cover: "from-orange-500 via-rose-500 to-fuchsia-600", status: "upcoming", notify: true },
  { id: "e3", kind: "challenge", title: "Desafio Semanal: 200 questões", subject: "Multidisciplinar", host: "Comunidade", startsAt: now - DAY, durationMin: 7 * 24 * 60, participants: 8421, capacity: 10000, xp: 500, cover: "from-amber-400 via-orange-500 to-rose-600", status: "live", joined: true },
  { id: "e4", kind: "sprint", title: "Sprint ENEM — Reta Final", subject: "ENEM 2026", host: "Equipe Norta Academy", startsAt: now + 5 * DAY, durationMin: 14 * 24 * 60, participants: 4310, capacity: 8000, xp: 2000, cover: "from-indigo-600 via-violet-600 to-fuchsia-600", status: "upcoming" },
  { id: "e5", kind: "workshop", title: "Workshop: Como destruir a redação", subject: "Redação", host: "Profa. Júlia", startsAt: now + 3 * DAY, durationMin: 90, participants: 924, xp: 120, cover: "from-emerald-500 via-teal-500 to-cyan-500", status: "upcoming" },
  { id: "e6", kind: "live", title: "Revisão: Genética Mendeliana", subject: "Biologia", host: "Prof. Daniel", startsAt: now + 6 * HOUR, durationMin: 60, participants: 380, xp: 60, cover: "from-lime-500 via-emerald-500 to-teal-500", status: "upcoming" },
];

const RANKING = [
  { pos: 1, name: "Rafael M.", xp: 4820, badge: "🔥" },
  { pos: 2, name: "Ana P.",    xp: 4615, badge: "⚡" },
  { pos: 3, name: "Carlos H.", xp: 4380, badge: "🚀" },
  { pos: 4, name: "Marina S.", xp: 3920 },
  { pos: 5, name: "Lucas T.",  xp: 3710 },
  { pos: 12, name: "Você",     xp: 1240, you: true },
];

const KIND_META: Record<EventKind, { label: string; icon: any; color: string }> = {
  live:      { label: "Ao vivo",   icon: Radio,    color: "text-rose-500" },
  challenge: { label: "Desafio",   icon: Flame,    color: "text-amber-500" },
  sprint:    { label: "Sprint",    icon: Zap,      color: "text-violet-500" },
  workshop:  { label: "Workshop",  icon: Sparkles, color: "text-emerald-500" },
};

function fmtCountdown(ms: number): string {
  if (ms <= 0) return "agora";
  const d = Math.floor(ms / DAY);
  const h = Math.floor((ms % DAY) / HOUR);
  const m = Math.floor((ms % HOUR) / MIN);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

function fmtDate(ts: number) {
  const d = new Date(ts);
  return d.toLocaleString("pt-BR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
}

type Msg = { id: string; user: string; avatar: string; text: string; t: number; mod?: boolean };
const INITIAL_CHAT: Msg[] = [
  { id: "m1", user: "Helena (mod)", avatar: "PH", text: "Bem-vindos! Hoje: gráfico, vértice e Bhaskara 🎯", t: now - 10 * MIN, mod: true },
  { id: "m2", user: "Marina S.",   avatar: "MS", text: "Profa, dá pra revisar discriminante?", t: now - 6 * MIN },
  { id: "m3", user: "Pedro R.",    avatar: "PR", text: "Tô aprendendo MUITO 🔥", t: now - 4 * MIN },
  { id: "m4", user: "Ana P.",      avatar: "AP", text: "Quem mais tá no streak de 30 dias?", t: now - 2 * MIN },
];

const CHAT_HINTS = [
  "isso aí 🔥", "salvou demais", "muito top!", "quem tá no top 100?",
  "alguém anotou?", "boraaa", "💯", "vamos juntos", "explica de novo plz",
];
const CHAT_USERS = [
  { name: "Lucas T.", avatar: "LT" },
  { name: "Bia C.", avatar: "BC" },
  { name: "Diego F.", avatar: "DF" },
  { name: "Sofia R.", avatar: "SR" },
];

function EventosPage() {
  const [tick, setTick] = useState(0);
  const [tab, setTab] = useState<"todos" | "live" | "calendar">("todos");
  const [events, setEvents] = useState<EventItem[]>(INITIAL_EVENTS);
  const [active, setActive] = useState<EventItem>(INITIAL_EVENTS[0]);
  const [chat, setChat] = useState<Msg[]>(INITIAL_CHAT);
  const [draft, setDraft] = useState("");
  const chatRef = useRef<HTMLDivElement>(null);

  // tick clock for countdowns
  useEffect(() => {
    const id = setInterval(() => setTick(t => t + 1), 30_000);
    return () => clearInterval(id);
  }, []);

  // auto-scroll chat
  useEffect(() => {
    chatRef.current?.scrollTo({ top: chatRef.current.scrollHeight, behavior: "smooth" });
  }, [chat.length]);

  // simulated incoming chat
  useEffect(() => {
    const id = setInterval(() => {
      const u = CHAT_USERS[Math.floor(Math.random() * CHAT_USERS.length)];
      const t = CHAT_HINTS[Math.floor(Math.random() * CHAT_HINTS.length)];
      setChat(c => [...c.slice(-50), { id: crypto.randomUUID(), user: u.name, avatar: u.avatar, text: t, t: Date.now() }]);
    }, 8000);
    return () => clearInterval(id);
  }, []);

  // simulate participant fluctuations
  useEffect(() => {
    const id = setInterval(() => {
      setEvents(evs => evs.map(e => e.status === "live"
        ? { ...e, participants: Math.max(0, e.participants + Math.floor(Math.random() * 11) - 3) }
        : e));
    }, 4000);
    return () => clearInterval(id);
  }, []);

  const live = useMemo(() => events.filter(e => e.status === "live"), [events]);
  const upcoming = useMemo(() => events.filter(e => e.status === "upcoming").sort((a, b) => a.startsAt - b.startsAt), [events]);

  const visibleEvents = tab === "live" ? live : tab === "calendar" ? upcoming : events;

  function toggleJoin(id: string) {
    setEvents(evs => evs.map(e => e.id === id ? { ...e, joined: !e.joined, participants: e.joined ? e.participants - 1 : e.participants + 1 } : e));
  }
  function toggleNotify(id: string) {
    setEvents(evs => evs.map(e => e.id === id ? { ...e, notify: !e.notify } : e));
  }

  function send() {
    if (!draft.trim()) return;
    setChat(c => [...c, { id: crypto.randomUUID(), user: "Você", avatar: "VC", text: draft.trim(), t: Date.now() }]);
    setDraft("");
  }

  // calendar grid (current month)
  const cal = useMemo(() => {
    const d = new Date();
    const year = d.getFullYear();
    const month = d.getMonth();
    const first = new Date(year, month, 1);
    const days = new Date(year, month + 1, 0).getDate();
    const startWd = first.getDay();
    const grid: ({ day: number; events: EventItem[] } | null)[] = [];
    for (let i = 0; i < startWd; i++) grid.push(null);
    for (let i = 1; i <= days; i++) {
      const dayStart = new Date(year, month, i).getTime();
      const dayEnd = dayStart + DAY;
      const evs = events.filter(e => e.startsAt >= dayStart && e.startsAt < dayEnd);
      grid.push({ day: i, events: evs });
    }
    return { grid, label: first.toLocaleDateString("pt-BR", { month: "long", year: "numeric" }), today: new Date().getDate() };
  }, [events, tick]);

  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      {/* HERO featured event */}
      <div className="relative overflow-hidden border-b border-border">
        <div className={`absolute inset-0 bg-gradient-to-br ${active.cover} opacity-90`} />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(255,255,255,0.2),transparent_50%)]" />
        <div className="absolute inset-0 bg-gradient-to-t from-background via-background/50 to-transparent" />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
          <div className="flex items-center gap-2 mb-4">
            <Badge className="bg-rose-500 hover:bg-rose-500 text-white gap-1.5 border-0">
              <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
              {active.status === "live" ? "AO VIVO AGORA" : "EM DESTAQUE"}
            </Badge>
            <span className="text-xs text-white/80">{active.subject} · {active.host}</span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-display font-bold text-white max-w-3xl drop-shadow-lg">
            {active.title}
          </h1>

          <div className="flex flex-wrap items-center gap-4 mt-5 text-sm text-white/90">
            <span className="flex items-center gap-1.5"><Users className="w-4 h-4" /> <b className="tabular-nums">{active.participants.toLocaleString("pt-BR")}</b> assistindo</span>
            <span className="flex items-center gap-1.5"><Sparkles className="w-4 h-4" /> +{active.xp} XP</span>
            <span className="flex items-center gap-1.5"><Clock className="w-4 h-4" /> {active.durationMin} min</span>
          </div>

          <div className="flex flex-wrap gap-3 mt-6">
            <Button size="lg" className="bg-white text-foreground hover:bg-white/90 shadow-2xl">
              <Play className="w-5 h-5 mr-2" fill="currentColor" /> Entrar agora
            </Button>
            <Button size="lg" variant="outline" className="bg-white/10 border-white/30 text-white hover:bg-white/20 backdrop-blur">
              <BellRing className="w-5 h-5 mr-2" /> Lembrar
            </Button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        {/* Tabs */}
        <div className="flex flex-wrap items-center gap-2 mb-6">
          {([
            { k: "todos", label: "Todos eventos", icon: Sparkles },
            { k: "live", label: `Ao vivo · ${live.length}`, icon: Radio },
            { k: "calendar", label: "Calendário", icon: Calendar },
          ] as const).map(t => {
            const a = tab === t.k;
            const I = t.icon;
            return (
              <button key={t.k} onClick={() => setTab(t.k)}
                className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium border transition-all ${
                  a ? "bg-foreground text-background border-foreground" : "bg-card border-border hover:border-foreground/40"
                }`}>
                <I className="w-4 h-4" /> {t.label}
              </button>
            );
          })}
        </div>

        <div className="grid lg:grid-cols-[1fr_360px] gap-6">
          {/* MAIN */}
          <div className="min-w-0 space-y-6">
            {tab === "calendar" ? (
              <div className="bg-card border border-border rounded-2xl p-5">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="font-display font-bold capitalize">{cal.label}</h2>
                  <span className="text-xs text-muted-foreground">{events.filter(e => e.status === "upcoming").length} eventos próximos</span>
                </div>
                <div className="grid grid-cols-7 gap-1 text-[10px] font-bold uppercase text-muted-foreground mb-2">
                  {["D", "S", "T", "Q", "Q", "S", "S"].map((d, i) => <div key={i} className="text-center">{d}</div>)}
                </div>
                <div className="grid grid-cols-7 gap-1">
                  {cal.grid.map((cell, i) => (
                    <div key={i} className={`aspect-square p-1.5 rounded-md border text-xs flex flex-col ${
                      cell?.day === cal.today ? "border-primary bg-primary/5" : "border-border bg-card/40"
                    }`}>
                      {cell && (
                        <>
                          <span className={`font-bold ${cell.day === cal.today ? "text-primary" : ""}`}>{cell.day}</span>
                          <div className="flex flex-wrap gap-0.5 mt-auto">
                            {cell.events.slice(0, 3).map(e => (
                              <span key={e.id} title={e.title} className={`w-1.5 h-1.5 rounded-full bg-gradient-to-br ${e.cover}`} />
                            ))}
                          </div>
                        </>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {/* Event grid */}
            <div className="grid sm:grid-cols-2 gap-4">
              {visibleEvents.map(e => {
                const Icon = KIND_META[e.kind].icon;
                const live = e.status === "live";
                const ms = e.startsAt - Date.now();
                const cap = e.capacity ? Math.min(100, (e.participants / e.capacity) * 100) : null;
                return (
                  <div key={e.id} className="group bg-card border border-border rounded-2xl overflow-hidden hover:border-foreground/30 transition-all">
                    <button onClick={() => setActive(e)} className="block w-full text-left">
                      <div className={`relative h-32 bg-gradient-to-br ${e.cover} overflow-hidden`}>
                        <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_30%,rgba(255,255,255,0.25),transparent_50%)]" />
                        <div className="absolute top-3 left-3 flex items-center gap-2">
                          {live ? (
                            <Badge className="bg-rose-500 hover:bg-rose-500 text-white border-0 gap-1">
                              <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" /> LIVE
                            </Badge>
                          ) : (
                            <Badge variant="secondary" className="gap-1 bg-black/30 text-white border-0 backdrop-blur">
                              <Icon className="w-3 h-3" /> {KIND_META[e.kind].label}
                            </Badge>
                          )}
                        </div>
                        <div className="absolute bottom-3 left-3 right-3 text-white">
                          <div className="text-[10px] uppercase font-bold tracking-wider opacity-80">{e.subject}</div>
                          <div className="text-base font-display font-bold leading-tight line-clamp-2 drop-shadow">{e.title}</div>
                        </div>
                      </div>
                    </button>

                    <div className="p-4">
                      <div className="flex items-center justify-between text-xs text-muted-foreground mb-2">
                        <span className="flex items-center gap-1"><Users className="w-3.5 h-3.5" /> <b className="text-foreground tabular-nums">{e.participants.toLocaleString("pt-BR")}</b></span>
                        <span className="flex items-center gap-1">{live ? <span className="text-rose-500 font-bold">● ao vivo</span> : <><Clock className="w-3.5 h-3.5" /> em {fmtCountdown(ms)}</>}</span>
                      </div>

                      {cap !== null && (
                        <div className="mb-3">
                          <div className="flex items-center justify-between text-[10px] text-muted-foreground mb-1">
                            <span>Vagas</span>
                            <span>{e.participants}/{e.capacity}</span>
                          </div>
                          <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                            <div className={`h-full bg-gradient-to-r ${e.cover}`} style={{ width: `${cap}%` }} />
                          </div>
                        </div>
                      )}

                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-amber-500 flex items-center gap-1">
                          <Sparkles className="w-3.5 h-3.5" /> +{e.xp} XP
                        </span>
                        <div className="flex gap-1.5">
                          <Button size="sm" variant="ghost" className="h-8 w-8 p-0" onClick={() => toggleNotify(e.id)} title="Lembrar">
                            <Bell className={`w-4 h-4 ${e.notify ? "fill-amber-500 text-amber-500" : ""}`} />
                          </Button>
                          <Button size="sm"
                            onClick={() => toggleJoin(e.id)}
                            className={e.joined ? "bg-emerald-600 hover:bg-emerald-700" : "bg-gradient-cta"}>
                            {e.joined ? "Inscrito ✓" : live ? "Entrar" : "Inscrever-se"}
                          </Button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* SIDEBAR */}
          <aside className="space-y-5">
            {/* Live chat */}
            {active.status === "live" && (
              <div className="bg-card border border-border rounded-2xl overflow-hidden flex flex-col h-[440px]">
                <div className="px-4 py-3 border-b border-border flex items-center justify-between">
                  <h3 className="font-bold text-sm flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
                    Chat ao vivo
                  </h3>
                  <span className="text-xs text-muted-foreground">{active.participants.toLocaleString("pt-BR")} online</span>
                </div>
                <div ref={chatRef} className="flex-1 overflow-y-auto p-3 space-y-2.5">
                  {chat.map(m => (
                    <div key={m.id} className="flex gap-2 text-sm">
                      <div className={`w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold text-white shrink-0 ${
                        m.mod ? "bg-gradient-to-br from-amber-400 to-orange-500" : "bg-gradient-to-br from-fuchsia-500 to-violet-600"
                      }`}>
                        {m.avatar}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className={`text-xs font-bold ${m.mod ? "text-amber-500" : ""}`}>{m.user}</span>
                          {m.mod && <Badge variant="secondary" className="h-4 text-[9px] px-1 py-0">MOD</Badge>}
                        </div>
                        <p className="text-xs leading-snug break-words">{m.text}</p>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="p-3 border-t border-border flex gap-2">
                  <Input maxLength={200} value={draft} onChange={e => setDraft(e.target.value)} onKeyDown={e => e.key === "Enter" && send()} placeholder="Diga algo..." className="h-9" />
                  <Button size="sm" onClick={send} className="h-9 bg-gradient-cta"><Send className="w-4 h-4" /></Button>
                </div>
              </div>
            )}

            {/* Ranking */}
            <div className="bg-gradient-to-br from-amber-500/10 via-fuchsia-500/10 to-violet-500/10 border border-border rounded-2xl p-5">
              <h3 className="font-display font-bold flex items-center gap-2 mb-3">
                <Trophy className="w-4 h-4 text-amber-500" /> Ranking de eventos
              </h3>
              <div className="space-y-1.5">
                {RANKING.slice(0, 5).map(r => (
                  <div key={r.pos} className="flex items-center gap-2 p-2 rounded-lg bg-card/60">
                    <span className={`text-xs font-display font-black w-6 tabular-nums ${
                      r.pos === 1 ? "text-amber-500" : r.pos === 2 ? "text-zinc-400" : r.pos === 3 ? "text-orange-600" : "text-muted-foreground"
                    }`}>#{r.pos}</span>
                    <div className="w-7 h-7 rounded-full bg-gradient-to-br from-fuchsia-500 to-violet-600 flex items-center justify-center text-white text-[10px] font-bold">
                      {r.name.split(" ").map(n => n[0]).join("")}
                    </div>
                    <span className="text-xs font-medium flex-1 truncate">{r.name}</span>
                    {r.badge && <span className="text-sm">{r.badge}</span>}
                    <span className="text-xs tabular-nums font-bold">{r.xp}</span>
                  </div>
                ))}
                <div className="border-t border-border pt-1.5 mt-1.5">
                  {RANKING.filter(r => r.you).map(r => (
                    <div key={r.pos} className="flex items-center gap-2 p-2 rounded-lg bg-primary/10 ring-1 ring-primary/30">
                      <span className="text-xs font-display font-black text-primary w-6 tabular-nums">#{r.pos}</span>
                      <div className="w-7 h-7 rounded-full bg-gradient-cta flex items-center justify-center text-white text-[10px] font-bold">VC</div>
                      <span className="text-xs font-bold flex-1">Você</span>
                      <span className="text-xs tabular-nums font-bold text-primary">{r.xp}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Notifications preview */}
            <div className="bg-card border border-border rounded-2xl p-5">
              <h3 className="font-display font-bold flex items-center gap-2 mb-3">
                <Bell className="w-4 h-4 text-primary" /> Notificações
              </h3>
              <div className="space-y-2.5">
                {[
                  { i: BellRing, c: "text-rose-500 bg-rose-500/10", t: "A live de Função Quadrática começou!", s: "agora" },
                  { i: Trophy,   c: "text-amber-500 bg-amber-500/10", t: "Você subiu para a posição #12", s: "1h" },
                  { i: Flame,    c: "text-orange-500 bg-orange-500/10", t: "Desafio semanal: faltam 47 questões", s: "2h" },
                  { i: Zap,      c: "text-violet-500 bg-violet-500/10", t: "Sprint ENEM começa em 5 dias", s: "ontem" },
                ].map((n, i) => {
                  const I = n.i;
                  return (
                    <div key={i} className="flex gap-3 p-2 rounded-lg hover:bg-muted/50 cursor-pointer">
                      <div className={`w-8 h-8 rounded-lg ${n.c} flex items-center justify-center shrink-0`}>
                        <I className="w-4 h-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-medium leading-snug">{n.t}</p>
                        <span className="text-[10px] text-muted-foreground">{n.s}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Sprint CTA */}
            <div className="relative overflow-hidden rounded-2xl p-5 bg-gradient-to-br from-violet-600 to-fuchsia-600 text-white">
              <Crown className="absolute -top-4 -right-4 w-24 h-24 opacity-20" />
              <div className="relative">
                <Badge className="bg-white/20 hover:bg-white/20 text-white border-0 mb-2">SPRINT ENEM</Badge>
                <h3 className="font-display font-bold text-lg leading-tight">14 dias intensivos rumo aos 900+</h3>
                <p className="text-xs opacity-90 mt-1">Aulas diárias, simulados e ranking exclusivo.</p>
                <Button size="sm" className="mt-3 bg-white text-fuchsia-600 hover:bg-white/90 w-full">
                  Garantir vaga <ChevronRight className="w-4 h-4 ml-1" />
                </Button>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
