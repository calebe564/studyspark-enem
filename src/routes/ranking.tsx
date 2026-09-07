import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Trophy, Crown, Flame, Zap, TrendingUp, Users, Sparkles,
  ChevronUp, Calculator, BookOpen, Globe2, FlaskConical, Swords,
} from "lucide-react";
import { getRankings } from "@/lib/xp.functions";
import { useAuth } from "@/hooks/useAuth";

export const Route = createFileRoute("/ranking")({
  head: () => ({
    meta: [
      { title: "Ranking ao vivo de estudos - PROVAZ" },
      { name: "description", content: "Competição gamer premium: rankings global, semanal, mensal e por matéria. Quem estuda mais, sobe mais." },
      { property: "og:title", content: "Ranking ao vivo de estudos — PROVAZ" },
      { property: "og:description", content: "Rankings global, semanal, mensal e por matéria: veja quem mais estuda para o ENEM na PROVAZ." },
      { property: "og:url", content: "https://provazpro.com/ranking" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://provazpro.com/ranking" }],
  }),
  component: RankingPage,
});

type Scope = "weekly" | "monthly" | "global" | "area";
type Area = "matematica" | "linguagens" | "humanas" | "natureza";

const SCOPE_META: Record<Scope, { label: string; icon: typeof Trophy; gradient: string; suffix: string; sub: string }> = {
  weekly:  { label: "Semanal", icon: TrendingUp, gradient: "from-blue-500 via-cyan-400 to-teal-400",       suffix: "XP", sub: "últimos 7 dias" },
  monthly: { label: "Mensal",  icon: Sparkles,   gradient: "from-violet-500 via-fuchsia-500 to-pink-500",  suffix: "XP", sub: "últimos 30 dias" },
  global:  { label: "Global",  icon: Zap,        gradient: "from-amber-400 via-orange-500 to-red-500",    suffix: "XP", sub: "todo o tempo" },
  area:    { label: "Matéria", icon: Swords,     gradient: "from-emerald-400 via-green-500 to-lime-500",  suffix: "XP", sub: "por área de conhecimento" },
};

const AREA_META: Record<Area, { label: string; icon: typeof Calculator; gradient: string }> = {
  matematica: { label: "Matemática", icon: Calculator,  gradient: "from-cyan-500 to-blue-600" },
  linguagens: { label: "Linguagens", icon: BookOpen,    gradient: "from-amber-500 to-orange-600" },
  humanas:    { label: "Humanas",    icon: Globe2,      gradient: "from-rose-500 to-red-600" },
  natureza:   { label: "Natureza",   icon: FlaskConical,gradient: "from-emerald-500 to-teal-600" },
};

function RankingPage() {
  const { user, loading: authLoading } = useAuth();
  const [scope, setScope] = useState<Scope>("weekly");
  const [area, setArea] = useState<Area>("matematica");
  const fetchRankings = useServerFn(getRankings);

  const query = useQuery({
    queryKey: ["rankings", scope, scope === "area" ? area : null, user?.id ?? null],
    enabled: !authLoading && !!user,
    queryFn: () => fetchRankings({ data: { scope, area: scope === "area" ? area : undefined } }),
    staleTime: 30_000,
    refetchInterval: 60_000,
  });

  const meta = SCOPE_META[scope];

  if (!authLoading && !user) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <section className="max-w-2xl mx-auto px-4 py-20 text-center">
          <Trophy className="w-12 h-12 text-primary mx-auto mb-4" />
          <h1 className="text-3xl font-display font-bold mb-3">Entre para ver o ranking</h1>
          <p className="text-muted-foreground mb-6">Faça login para competir com a comunidade PROVAZ.</p>
          <Link to="/auth"><Button className="bg-gradient-cta shadow-glow">Entrar / Cadastrar</Button></Link>
        </section>
        <Footer />
      </div>
    );
  }

  const top = query.data?.top ?? [];
  const top3 = top.slice(0, 3);
  const rest = top.slice(3);
  const me = query.data?.me ?? null;
  const total = query.data?.totalParticipants ?? 0;

  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      {/* ARENA HERO */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 md:pt-10">
        <Card className="relative overflow-hidden border-0 p-6 md:p-10 bg-slate-950 text-white shadow-2xl">
          {/* Arena backdrop */}
          <div className={`absolute inset-0 bg-gradient-to-br ${meta.gradient} opacity-30`} />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(255,255,255,0.18),transparent_60%)]" />
          <div
            className="absolute inset-0 opacity-[0.12]"
            style={{
              backgroundImage:
                "linear-gradient(rgba(255,255,255,0.4) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.4) 1px, transparent 1px)",
              backgroundSize: "48px 48px",
              maskImage: "radial-gradient(ellipse at top, black, transparent 70%)",
            }}
          />
          <div className="absolute -top-24 -right-24 w-80 h-80 rounded-full bg-white/10 blur-3xl" />

          <div className="relative grid md:grid-cols-[1fr_auto] gap-6 items-center">
            <div>
              <Badge className="bg-white/15 text-white border-white/30 backdrop-blur mb-4 uppercase tracking-widest text-[10px]">
                <Trophy className="w-3 h-3 mr-1" /> Live Arena
              </Badge>
              <h1 className="text-4xl md:text-6xl font-display font-bold mb-3 leading-[1.05]">
                Hall da Fama
              </h1>
              <p className="opacity-90 max-w-xl text-sm md:text-base">
                Competição em tempo real. Acumule XP estudando, completando missões, batendo simulados e mantendo o streak diário.
              </p>
            </div>

            {/* My rank card */}
            <div className="bg-white/10 backdrop-blur-xl rounded-2xl p-5 min-w-[240px] border border-white/20 shadow-xl">
              <div className="text-[10px] uppercase tracking-widest opacity-80 mb-1">Sua posição - {meta.label}</div>
              <div className="flex items-baseline gap-2">
                <span className="text-6xl font-display font-bold tabular-nums">
                  {me?.rank ? `#${me.rank}` : "—"}
                </span>
                {total > 0 && <span className="text-sm opacity-80">de {total}</span>}
              </div>
              <div className="text-xs opacity-90 mt-3 flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5" />
                {me?.xp ? `${me.xp.toLocaleString("pt-BR")} XP` : "0 XP - comece agora"}
              </div>
            </div>
          </div>
        </Card>
      </section>

      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-6 md:py-8 space-y-5">
        {/* SCOPE TABS */}
        <Tabs value={scope} onValueChange={(v) => setScope(v as Scope)}>
          <TabsList className="grid grid-cols-4 w-full h-auto p-1 bg-muted/50">
            {(Object.keys(SCOPE_META) as Scope[]).map((s) => {
              const M = SCOPE_META[s];
              const Icon = M.icon;
              return (
                <TabsTrigger
                  key={s}
                  value={s}
                  className="gap-1.5 text-xs sm:text-sm py-2.5 data-[state=active]:bg-background data-[state=active]:shadow"
                >
                  <Icon className="w-3.5 h-3.5" /> {M.label}
                </TabsTrigger>
              );
            })}
          </TabsList>
        </Tabs>

        {/* AREA PICKER */}
        {scope === "area" && (
          <div className="flex gap-2 flex-wrap">
            {(Object.keys(AREA_META) as Area[]).map((a) => {
              const A = AREA_META[a];
              const Icon = A.icon;
              const active = a === area;
              return (
                <button
                  key={a}
                  onClick={() => setArea(a)}
                  className={`group relative overflow-hidden px-4 py-2.5 rounded-xl text-sm font-medium transition-all ${
                    active ? "text-white shadow-glow" : "bg-muted hover:bg-muted/80 text-foreground"
                  }`}
                >
                  {active && <div className={`absolute inset-0 bg-gradient-to-br ${A.gradient}`} />}
                  <span className="relative flex items-center gap-2">
                    <Icon className="w-4 h-4" /> {A.label}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        <div className="text-xs text-muted-foreground flex items-center gap-2">
          <Users className="w-3.5 h-3.5" />
          {meta.sub} · atualizado em tempo real
        </div>

        {/* PODIUM */}
        {query.isLoading ? (
          <div className="grid grid-cols-3 gap-3">
            {[0, 1, 2].map((i) => <Skeleton key={i} className="h-44 rounded-xl" />)}
          </div>
        ) : top.length === 0 ? (
          <Card className="p-10 text-center">
            <Trophy className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
            <p className="font-semibold mb-1">Ranking ainda vazio</p>
            <p className="text-sm text-muted-foreground">Seja o primeiro a aparecer aqui - complete uma missão para entrar.</p>
          </Card>
        ) : (
          <Podium top3={top3} gradient={meta.gradient} suffix={meta.suffix} />
        )}

        {/* LIST */}
        {rest.length > 0 && (
          <Card className="p-2 md:p-3 overflow-hidden">
            <div className="divide-y divide-border/60">
              {rest.map((p) => <RankRow key={p.user_id} player={p} suffix={meta.suffix} />)}
            </div>
          </Card>
        )}

        {/* My row at the bottom if not in top 100 */}
        {me && me.rank > 100 && (
          <Card className="p-3 ring-2 ring-primary/40 shadow-glow">
            <RankRow player={me} suffix={meta.suffix} />
          </Card>
        )}
      </section>

      <Footer />
    </div>
  );
}

type Player = { rank: number; user_id: string; display_name: string; initials: string; xp: number; isYou: boolean };

function Podium({ top3, gradient, suffix }: { top3: Player[]; gradient: string; suffix: string }) {
  const order = [top3[1], top3[0], top3[2]].filter(Boolean);
  const heights = ["h-32 md:h-44", "h-44 md:h-60", "h-24 md:h-36"];
  const medalColors = [
    "from-slate-300 to-slate-500",
    "from-amber-300 via-yellow-400 to-amber-600",
    "from-orange-400 to-orange-700",
  ];

  return (
    <div className="grid grid-cols-3 gap-2 md:gap-4 items-end">
      {order.map((p, i) => {
        const isFirst = p.rank === 1;
        return (
          <div key={p.user_id} className="flex flex-col items-center">
            <div className="relative mb-3">
              {isFirst && (
                <Crown className="absolute -top-8 left-1/2 -translate-x-1/2 w-8 h-8 text-amber-400 fill-amber-400 drop-shadow-[0_0_12px_rgba(251,191,36,0.6)] animate-bounce" />
              )}
              <div className={`relative w-16 h-16 md:w-20 md:h-20 rounded-full bg-gradient-to-br ${medalColors[i]} p-1 ${isFirst ? "shadow-[0_0_30px_rgba(251,191,36,0.5)]" : ""} ${p.isYou ? "ring-2 ring-primary ring-offset-2 ring-offset-background" : ""}`}>
                <div className="w-full h-full rounded-full bg-card flex items-center justify-center font-bold text-lg md:text-xl">
                  {p.initials}
                </div>
                <div className={`absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-gradient-to-br ${medalColors[i]} flex items-center justify-center text-white font-bold text-xs shadow-md`}>
                  {p.rank}
                </div>
              </div>
            </div>
            <div className="text-center mb-2 min-w-0 w-full px-1">
              <div className="font-semibold text-xs md:text-sm truncate">{p.isYou ? "Você" : p.display_name}</div>
            </div>
            <div className={`relative ${heights[i]} w-full rounded-t-xl bg-gradient-to-t ${gradient} flex flex-col items-center justify-end p-3 overflow-hidden shadow-lg`}>
              <div className="absolute inset-0 bg-gradient-to-t from-black/30 to-transparent" />
              <div className="absolute inset-x-0 top-0 h-px bg-white/30" />
              <div className="relative text-white text-center">
                <div className="text-lg md:text-2xl font-bold leading-none tabular-nums">{p.xp.toLocaleString("pt-BR")}</div>
                <div className="text-[10px] md:text-xs opacity-90 mt-0.5">{suffix}</div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function RankRow({ player, suffix }: { player: Player; suffix: string }) {
  return (
    <div className={`flex items-center gap-3 px-3 py-3 rounded-lg transition-colors ${player.isYou ? "bg-gradient-to-r from-primary/15 via-primary/5 to-transparent ring-1 ring-primary/30" : "hover:bg-muted/40"}`}>
      <div className={`w-10 text-center font-bold text-sm tabular-nums ${player.isYou ? "text-primary" : "text-muted-foreground"}`}>
        #{player.rank}
      </div>
      <div className={`w-10 h-10 rounded-full flex items-center justify-center font-semibold text-sm shrink-0 ${player.isYou ? "bg-gradient-cta text-white" : "bg-muted"}`}>
        {player.initials}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className={`font-medium text-sm truncate ${player.isYou ? "text-primary" : ""}`}>
            {player.isYou ? "Você" : player.display_name}
          </span>
          {player.isYou && <Badge className="bg-primary text-primary-foreground border-0 text-[9px] h-4 px-1.5">VOCÊ</Badge>}
        </div>
      </div>
      <div className="text-right min-w-[80px]">
        <div className="font-bold text-sm tabular-nums">{player.xp.toLocaleString("pt-BR")}</div>
        <div className="text-[10px] text-muted-foreground">{suffix}</div>
      </div>
    </div>
  );
}
