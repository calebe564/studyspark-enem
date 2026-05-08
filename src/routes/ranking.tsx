import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Trophy, Crown, Medal, Flame, Zap, TrendingUp, Users, UserPlus,
  ChevronUp, ChevronDown, Minus, Sparkles, Star,
} from "lucide-react";
import { useStudyPlan } from "@/hooks/useStudyPlan";

export const Route = createFileRoute("/ranking")({
  head: () => ({
    meta: [
      { title: "Ranking — Bom Estudo Enem" },
      { name: "description", content: "Compare seu desempenho com outros alunos. Ranking semanal, mensal, XP e streak." },
    ],
  }),
  component: RankingPage,
});

type Mode = "semanal" | "mensal" | "xp" | "streak";

interface Player {
  id: string;
  name: string;
  initials: string;
  level: number;
  xp: number;
  streak: number;
  weeklyXp: number;
  monthlyXp: number;
  trend: "up" | "down" | "same";
  trendValue: number;
  isFriend?: boolean;
  isYou?: boolean;
}

const ROSTER: Omit<Player, "isYou">[] = [
  { id: "1", name: "Lucas Mendes",  initials: "LM", level: 17, xp: 8420, streak: 42, weeklyXp: 1820, monthlyXp: 6210, trend: "up",   trendValue: 2, isFriend: true },
  { id: "2", name: "Marina Souza",  initials: "MS", level: 16, xp: 7910, streak: 31, weeklyXp: 1640, monthlyXp: 5780, trend: "up",   trendValue: 1 },
  { id: "3", name: "Pedro Rocha",   initials: "PR", level: 15, xp: 7240, streak: 28, weeklyXp: 1490, monthlyXp: 5210, trend: "down", trendValue: 1, isFriend: true },
  { id: "4", name: "Júlia Almeida", initials: "JA", level: 14, xp: 6680, streak: 22, weeklyXp: 1380, monthlyXp: 4920, trend: "same", trendValue: 0 },
  { id: "5", name: "Rafael Costa",  initials: "RC", level: 14, xp: 6320, streak: 19, weeklyXp: 1290, monthlyXp: 4610, trend: "up",   trendValue: 3 },
  { id: "6", name: "Beatriz Lima",  initials: "BL", level: 13, xp: 5910, streak: 17, weeklyXp: 1180, monthlyXp: 4280, trend: "down", trendValue: 2, isFriend: true },
  { id: "7", name: "Thiago Vieira", initials: "TV", level: 12, xp: 5420, streak: 14, weeklyXp: 1050, monthlyXp: 3940, trend: "up",   trendValue: 1 },
  { id: "8", name: "Ana Carolina",  initials: "AC", level: 12, xp: 5180, streak: 12, weeklyXp:  980, monthlyXp: 3720, trend: "same", trendValue: 0 },
  { id: "9", name: "Gabriel Reis",  initials: "GR", level: 11, xp: 4720, streak:  9, weeklyXp:  870, monthlyXp: 3380, trend: "down", trendValue: 1 },
  { id: "10", name: "Sofia Martins",initials: "SM", level: 11, xp: 4510, streak:  8, weeklyXp:  820, monthlyXp: 3210, trend: "up",   trendValue: 2 },
];

const MODE_META: Record<Mode, { label: string; key: keyof Pick<Player, "weeklyXp" | "monthlyXp" | "xp" | "streak">; icon: any; suffix: string; gradient: string }> = {
  semanal: { label: "Semanal", key: "weeklyXp",  icon: TrendingUp, suffix: "XP",   gradient: "from-blue-500 to-cyan-500" },
  mensal:  { label: "Mensal",  key: "monthlyXp", icon: Sparkles,   suffix: "XP",   gradient: "from-violet-500 to-fuchsia-500" },
  xp:      { label: "XP Total", key: "xp",       icon: Zap,        suffix: "XP",   gradient: "from-amber-500 to-orange-500" },
  streak:  { label: "Streak",  key: "streak",    icon: Flame,      suffix: "dias", gradient: "from-orange-500 to-red-500" },
};

function RankingPage() {
  const { plan, user } = useStudyPlan();
  const [mode, setMode] = useState<Mode>("semanal");
  const [scope, setScope] = useState<"global" | "friends">("global");

  const you: Player = useMemo(() => ({
    id: "you",
    name: user?.user_metadata?.display_name || user?.email?.split("@")[0] || "Você",
    initials: (user?.user_metadata?.display_name || user?.email || "Vc").slice(0, 2).toUpperCase(),
    level: plan?.userLevel ?? 1,
    xp: plan?.xp ?? 0,
    streak: plan?.streak ?? 0,
    weeklyXp: Math.floor((plan?.xp ?? 0) * 0.18),
    monthlyXp: Math.floor((plan?.xp ?? 0) * 0.55),
    trend: "up",
    trendValue: 1,
    isYou: true,
  }), [plan, user]);

  const fullList = useMemo(() => {
    const base: Player[] = [...ROSTER, you];
    return scope === "friends" ? base.filter((p) => p.isFriend || p.isYou) : base;
  }, [you, scope]);

  const sorted = useMemo(() => {
    const k = MODE_META[mode].key;
    return [...fullList].sort((a, b) => (b[k] as number) - (a[k] as number));
  }, [fullList, mode]);

  const yourRank = sorted.findIndex((p) => p.isYou) + 1;
  const top3 = sorted.slice(0, 3);
  const rest = sorted.slice(3);
  const meta = MODE_META[mode];

  return (
    <div className="min-h-screen bg-muted/20">
      <Navbar />

      {/* HERO */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 md:pt-10">
        <Card className="p-6 md:p-8 bg-gradient-cta text-white shadow-glow relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-glow opacity-40" />
          <div className="absolute -top-20 -right-20 w-64 h-64 rounded-full bg-white/10 blur-3xl" />
          <div className="relative grid md:grid-cols-[1fr_auto] gap-6 items-center">
            <div>
              <Badge className="bg-white/20 text-white border-white/30 backdrop-blur mb-3">
                <Trophy className="w-3 h-3 mr-1" /> RANKING
              </Badge>
              <h1 className="text-3xl md:text-5xl font-display font-bold mb-2">
                Hall da Fama
              </h1>
              <p className="opacity-90 max-w-xl">
                Compare seu desempenho com a comunidade Bom Estudo. Quem estuda mais, sobe mais.
              </p>
            </div>
            <div className="bg-white/15 backdrop-blur rounded-2xl p-5 min-w-[220px]">
              <div className="text-xs opacity-80 mb-1">Sua posição em "{meta.label}"</div>
              <div className="flex items-baseline gap-2">
                <span className="text-5xl font-bold">#{yourRank}</span>
                <span className="text-sm opacity-80">de {sorted.length}</span>
              </div>
              <div className="text-xs opacity-90 mt-2 flex items-center gap-1">
                <ChevronUp className="w-3 h-3" /> subiu 1 posição esta semana
              </div>
            </div>
          </div>
        </Card>
      </section>

      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-6 md:py-8 space-y-5">
        {/* CONTROLS */}
        <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
          <Tabs value={mode} onValueChange={(v) => setMode(v as Mode)}>
            <TabsList className="grid grid-cols-4 w-full sm:w-auto">
              {(Object.keys(MODE_META) as Mode[]).map((m) => {
                const M = MODE_META[m];
                const Icon = M.icon;
                return (
                  <TabsTrigger key={m} value={m} className="gap-1.5 text-xs sm:text-sm">
                    <Icon className="w-3.5 h-3.5" /> {M.label}
                  </TabsTrigger>
                );
              })}
            </TabsList>
          </Tabs>

          <div className="flex gap-2">
            <Button
              variant={scope === "global" ? "default" : "outline"}
              size="sm"
              onClick={() => setScope("global")}
              className={scope === "global" ? "bg-gradient-cta" : ""}
            >
              <Users className="w-3.5 h-3.5 mr-1.5" /> Global
            </Button>
            <Button
              variant={scope === "friends" ? "default" : "outline"}
              size="sm"
              onClick={() => setScope("friends")}
              className={scope === "friends" ? "bg-gradient-cta" : ""}
            >
              <UserPlus className="w-3.5 h-3.5 mr-1.5" /> Amigos
            </Button>
          </div>
        </div>

        {/* PODIUM */}
        <Podium top3={top3} mode={mode} />

        {/* LIST */}
        <Card className="p-2 md:p-3 overflow-hidden">
          <div className="divide-y">
            {rest.map((p, i) => (
              <RankRow key={p.id} player={p} rank={i + 4} mode={mode} />
            ))}
          </div>
        </Card>

        {/* INVITE */}
        <Card className="p-5 md:p-6 bg-gradient-to-br from-primary/10 via-fuchsia-500/5 to-transparent border-primary/20">
          <div className="flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left">
            <div className="w-12 h-12 rounded-xl bg-gradient-cta flex items-center justify-center shrink-0 shadow-glow">
              <UserPlus className="w-6 h-6 text-white" />
            </div>
            <div className="flex-1">
              <h3 className="font-semibold mb-1">Convide amigos para competir 🚀</h3>
              <p className="text-sm text-muted-foreground">Estudar acompanhado é 2x mais divertido. Crie um ranking só com a sua turma.</p>
            </div>
            <Button className="bg-gradient-cta shadow-glow">Convidar amigos</Button>
          </div>
        </Card>
      </section>

      <Footer />
    </div>
  );
}

function Podium({ top3, mode }: { top3: Player[]; mode: Mode }) {
  const meta = MODE_META[mode];
  // arrange: 2nd, 1st, 3rd
  const order = [top3[1], top3[0], top3[2]].filter(Boolean);
  const heights = ["h-32 md:h-40", "h-40 md:h-52", "h-24 md:h-32"];
  const ranks = [2, 1, 3];
  const medalColors = [
    "from-slate-300 to-slate-500",
    "from-amber-300 to-amber-500",
    "from-orange-300 to-orange-600",
  ];

  return (
    <div className="grid grid-cols-3 gap-2 md:gap-4 items-end">
      {order.map((p, i) => {
        const rank = ranks[i];
        const value = (p[meta.key] as number).toLocaleString("pt-BR");
        const isFirst = rank === 1;
        return (
          <div key={p.id} className="flex flex-col items-center">
            <div className="relative mb-3">
              {isFirst && <Crown className="absolute -top-7 left-1/2 -translate-x-1/2 w-7 h-7 text-amber-400 fill-amber-400 drop-shadow-lg animate-bounce" />}
              <div className={`relative w-16 h-16 md:w-20 md:h-20 rounded-full bg-gradient-to-br ${medalColors[i]} p-1 ${isFirst ? "shadow-glow" : ""} ${p.isYou ? "ring-2 ring-primary ring-offset-2 ring-offset-background" : ""}`}>
                <div className="w-full h-full rounded-full bg-card flex items-center justify-center font-bold text-lg md:text-xl">
                  {p.initials}
                </div>
                <div className={`absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-gradient-to-br ${medalColors[i]} flex items-center justify-center text-white font-bold text-xs shadow-md`}>
                  {rank}
                </div>
              </div>
            </div>
            <div className="text-center mb-2 min-w-0 w-full">
              <div className="font-semibold text-xs md:text-sm truncate">{p.isYou ? "Você" : p.name}</div>
              <div className="text-[10px] md:text-xs text-muted-foreground">Nv {p.level}</div>
            </div>
            <div className={`relative ${heights[i]} w-full rounded-t-xl bg-gradient-to-t ${meta.gradient} flex flex-col items-center justify-end p-3 overflow-hidden shadow-lg`}>
              <div className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent" />
              <div className="relative text-white text-center">
                <div className="text-lg md:text-2xl font-bold leading-none">{value}</div>
                <div className="text-[10px] md:text-xs opacity-90 mt-0.5">{meta.suffix}</div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function RankRow({ player, rank, mode }: { player: Player; rank: number; mode: Mode }) {
  const meta = MODE_META[mode];
  const value = (player[meta.key] as number).toLocaleString("pt-BR");
  const Trend = player.trend === "up" ? ChevronUp : player.trend === "down" ? ChevronDown : Minus;
  const trendColor = player.trend === "up" ? "text-success" : player.trend === "down" ? "text-destructive" : "text-muted-foreground";

  return (
    <div className={`flex items-center gap-3 px-3 py-3 rounded-lg transition-colors ${player.isYou ? "bg-gradient-to-r from-primary/15 via-primary/5 to-transparent ring-1 ring-primary/30" : "hover:bg-muted/40"}`}>
      <div className={`w-8 text-center font-bold text-sm ${player.isYou ? "text-primary" : "text-muted-foreground"}`}>
        #{rank}
      </div>
      <div className={`w-10 h-10 rounded-full flex items-center justify-center font-semibold text-sm shrink-0 ${player.isYou ? "bg-gradient-cta text-white" : "bg-muted"}`}>
        {player.initials}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className={`font-medium text-sm truncate ${player.isYou ? "text-primary" : ""}`}>
            {player.isYou ? "Você" : player.name}
          </span>
          {player.isYou && <Badge className="bg-primary text-primary-foreground border-0 text-[9px] h-4 px-1.5">VOCÊ</Badge>}
          {player.isFriend && !player.isYou && <Badge variant="outline" className="text-[9px] h-4 px-1.5 border-success/40 text-success">amigo</Badge>}
        </div>
        <div className="flex items-center gap-2 text-xs text-muted-foreground mt-0.5">
          <span>Nv {player.level}</span>
          <span className="opacity-50">·</span>
          <span className="flex items-center gap-0.5"><Flame className="w-3 h-3 text-orange-500" /> {player.streak}d</span>
        </div>
      </div>
      <div className="flex items-center gap-3 shrink-0">
        <div className={`flex items-center gap-0.5 text-xs ${trendColor}`}>
          <Trend className="w-3.5 h-3.5" />
          {player.trendValue > 0 && <span>{player.trendValue}</span>}
        </div>
        <div className="text-right min-w-[70px]">
          <div className="font-bold text-sm">{value}</div>
          <div className="text-[10px] text-muted-foreground">{meta.suffix}</div>
        </div>
      </div>
    </div>
  );
}
