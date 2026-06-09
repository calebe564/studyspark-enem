import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Flame, Trophy, Sparkles, Zap, RefreshCw, Crown, Medal, Target,
  CheckCircle2, Clock, Loader2, Award, TrendingUp, Lock,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
  listActiveEvents,
  getEventDetail,
  getMyEventMissions,
  claimMission,
  regenerateMissions,
  getEventRanking,
  type EventMission,
} from "@/lib/missions.functions";

export const Route = createFileRoute("/missoes")({
  head: () => ({
    meta: [
      { title: "Missões & Eventos — Bom Estudo" },
      { name: "description", content: "Eventos sazonais, missões personalizadas pela Lume IA e ranking ENEM em tempo real." },
    ],
  }),
  component: MissoesPage,
});

const DIFF_STYLE: Record<string, { label: string; color: string; glow: string }> = {
  facil: { label: "Fácil", color: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30", glow: "shadow-emerald-500/20" },
  normal: { label: "Normal", color: "bg-sky-500/15 text-sky-300 border-sky-500/30", glow: "shadow-sky-500/20" },
  dificil: { label: "Difícil", color: "bg-violet-500/15 text-violet-300 border-violet-500/30", glow: "shadow-violet-500/20" },
  epica: { label: "Épica", color: "bg-amber-500/15 text-amber-300 border-amber-500/40", glow: "shadow-amber-500/30" },
};

const CAT_ICON: Record<string, string> = {
  estudo: "📚", questoes: "🎯", redacao: "✍️", revisao: "🔁",
  simulado: "📝", comunidade: "💬", foco: "🧘",
};

function MissoesPage() {
  const list = useServerFn(listActiveEvents);
  const { data: eventsData, isLoading } = useQuery({
    queryKey: ["missions", "events"],
    queryFn: () => list({}),
  });
  const events = eventsData?.events ?? [];
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedSlug && events.length > 0) setSelectedSlug(events[0].slug);
  }, [events, selectedSlug]);

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="max-w-6xl mx-auto px-4 py-6 space-y-6">
        <header className="space-y-2">
          <div className="flex items-center gap-2 text-xs uppercase tracking-widest text-muted-foreground">
            <Sparkles className="size-3" /> Lume Missions
          </div>
          <h1 className="text-3xl md:text-4xl font-bold bg-gradient-to-r from-orange-400 via-pink-400 to-violet-400 bg-clip-text text-transparent">
            Eventos & Missões
          </h1>
          <p className="text-muted-foreground text-sm max-w-2xl">
            Entre nos eventos sazonais, complete missões personalizadas pela Lume IA e suba no ranking.
          </p>
        </header>

        {isLoading ? (
          <div className="flex items-center justify-center py-20 text-muted-foreground">
            <Loader2 className="size-6 animate-spin" />
          </div>
        ) : events.length === 0 ? (
          <EmptyEvents />
        ) : (
          <>
            <EventCarousel events={events} selected={selectedSlug} onSelect={setSelectedSlug} />
            {selectedSlug && <EventPanel slug={selectedSlug} />}
          </>
        )}
      </main>
    </div>
  );
}

function EmptyEvents() {
  return (
    <div className="border border-dashed rounded-2xl p-12 text-center space-y-3">
      <Trophy className="size-10 mx-auto text-muted-foreground" />
      <h2 className="text-lg font-semibold">Nenhum evento ativo no momento</h2>
      <p className="text-sm text-muted-foreground">Volte em breve — novas maratonas chegam toda semana.</p>
    </div>
  );
}

function EventCarousel({
  events,
  selected,
  onSelect,
}: {
  events: Array<{ id: string; slug: string; title: string; description: string | null; banner_emoji: string; accent_color: string; ends_at: string; reward_xp: number }>;
  selected: string | null;
  onSelect: (s: string) => void;
}) {
  return (
    <ScrollArea className="w-full">
      <div className="flex gap-3 pb-2">
        {events.map((ev) => {
          const isSel = ev.slug === selected;
          const daysLeft = Math.max(0, Math.ceil((new Date(ev.ends_at).getTime() - Date.now()) / 86400000));
          return (
            <button
              key={ev.id}
              onClick={() => onSelect(ev.slug)}
              className={cn(
                "relative min-w-[280px] md:min-w-[340px] text-left rounded-2xl p-5 border transition-all overflow-hidden",
                "bg-gradient-to-br from-card via-card to-card/80",
                isSel ? "border-primary ring-2 ring-primary/40 shadow-lg shadow-primary/20" : "border-border hover:border-primary/40",
              )}
              style={isSel ? { boxShadow: `0 0 40px -10px ${ev.accent_color}` } : undefined}
            >
              <div className="text-4xl mb-2">{ev.banner_emoji}</div>
              <div className="font-bold text-base mb-1 line-clamp-1">{ev.title}</div>
              <div className="text-xs text-muted-foreground line-clamp-2 mb-3">{ev.description}</div>
              <div className="flex items-center gap-2 text-xs">
                <Badge variant="secondary" className="gap-1">
                  <Clock className="size-3" /> {daysLeft}d restantes
                </Badge>
                <Badge className="gap-1 bg-amber-500/20 text-amber-300 border-amber-500/30 hover:bg-amber-500/20">
                  <Zap className="size-3" /> +{ev.reward_xp} XP
                </Badge>
              </div>
            </button>
          );
        })}
      </div>
    </ScrollArea>
  );
}

function EventPanel({ slug }: { slug: string }) {
  const detail = useServerFn(getEventDetail);
  const missions = useServerFn(getMyEventMissions);
  const ranking = useServerFn(getEventRanking);
  const claim = useServerFn(claimMission);
  const regen = useServerFn(regenerateMissions);
  const qc = useQueryClient();

  const { data: detailData, isLoading: detailLoading } = useQuery({
    queryKey: ["missions", "event", slug],
    queryFn: () => detail({ data: { slug } }),
  });

  const eventId = detailData?.event.id;

  const { data: missionsData, isLoading: missionsLoading, isFetching: missionsFetching } = useQuery({
    queryKey: ["missions", "list", eventId],
    queryFn: () => missions({ data: { eventId: eventId! } }),
    enabled: !!eventId,
  });

  const { data: rankingData } = useQuery({
    queryKey: ["missions", "ranking", eventId],
    queryFn: () => ranking({ data: { eventId: eventId!, limit: 50 } }),
    enabled: !!eventId,
  });

  const claimM = useMutation({
    mutationFn: (missionId: string) => claim({ data: { missionId } }),
    onSuccess: (res) => {
      if (!res.alreadyClaimed) toast.success(`+${res.xpAwarded} XP! Missão concluída 🔥`);
      qc.invalidateQueries({ queryKey: ["missions", "list", eventId] });
      qc.invalidateQueries({ queryKey: ["missions", "ranking", eventId] });
      qc.invalidateQueries({ queryKey: ["missions", "event", slug] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const regenM = useMutation({
    mutationFn: () => regen({ data: { eventId: eventId! } }),
    onSuccess: () => {
      toast.info("Pedindo missões novas pra Lume...");
      qc.invalidateQueries({ queryKey: ["missions", "list", eventId] });
    },
  });

  if (detailLoading || !detailData) {
    return (
      <div className="flex items-center justify-center py-12 text-muted-foreground">
        <Loader2 className="size-5 animate-spin" />
      </div>
    );
  }

  const event = detailData.event;
  const me = detailData.participant;
  const myMissions = missionsData?.missions ?? [];
  const completed = myMissions.filter((m) => m.status === "completed").length;
  const pending = myMissions.filter((m) => m.status === "pending").length;
  const myRank = rankingData?.myRank ?? null;

  return (
    <div className="space-y-6">
      {/* Hero */}
      <div
        className="relative rounded-3xl p-6 md:p-8 overflow-hidden border"
        style={{
          background: `radial-gradient(circle at 0% 0%, ${event.accent_color}33, transparent 60%), radial-gradient(circle at 100% 100%, ${event.accent_color}22, transparent 60%)`,
        }}
      >
        <div className="absolute inset-0 bg-card/40 backdrop-blur-xl" />
        <div className="relative grid md:grid-cols-3 gap-6 items-center">
          <div className="md:col-span-2 space-y-3">
            <div className="flex items-center gap-3">
              <span className="text-5xl">{event.banner_emoji}</span>
              <div>
                <h2 className="text-2xl md:text-3xl font-bold">{event.title}</h2>
                <p className="text-sm text-muted-foreground">{event.description}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Badge variant="outline" className="gap-1"><Sparkles className="size-3" /> Lume IA</Badge>
              <Badge variant="outline" className="gap-1"><Flame className="size-3" /> Tema {event.theme}</Badge>
              <Badge className="gap-1 bg-amber-500/20 text-amber-300 border-amber-500/30 hover:bg-amber-500/20">
                <Trophy className="size-3" /> Bônus final +{event.reward_xp} XP
              </Badge>
            </div>
          </div>
          <div className="grid grid-cols-3 md:grid-cols-1 gap-3">
            <StatBox icon={<Zap className="size-4" />} label="Score" value={me?.score ?? 0} />
            <StatBox icon={<CheckCircle2 className="size-4" />} label="Concluídas" value={me?.missions_done ?? completed} />
            <StatBox icon={<Crown className="size-4" />} label="Rank" value={myRank ? `#${myRank.rank}` : "—"} />
          </div>
        </div>
      </div>

      <Tabs defaultValue="missions">
        <TabsList>
          <TabsTrigger value="missions" className="gap-2"><Target className="size-4" />Missões {pending > 0 && <Badge variant="secondary" className="ml-1">{pending}</Badge>}</TabsTrigger>
          <TabsTrigger value="ranking" className="gap-2"><Trophy className="size-4" />Ranking</TabsTrigger>
        </TabsList>

        <TabsContent value="missions" className="space-y-3 mt-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              {missionsLoading || missionsFetching
                ? "Lume está preparando suas missões..."
                : `${completed} de ${myMissions.length} concluídas`}
            </p>
            <Button size="sm" variant="ghost" onClick={() => regenM.mutate()} disabled={regenM.isPending || pending > 0}>
              <RefreshCw className={cn("size-4 mr-1", regenM.isPending && "animate-spin")} />
              {pending > 0 ? "Termine as atuais" : "Novas missões"}
            </Button>
          </div>

          {missionsLoading ? (
            <div className="grid gap-3">
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="h-24 rounded-xl bg-muted/30 animate-pulse" />
              ))}
            </div>
          ) : myMissions.length === 0 ? (
            <div className="border border-dashed rounded-xl p-8 text-center text-sm text-muted-foreground">
              Nenhuma missão ainda. A Lume vai gerar em instantes.
            </div>
          ) : (
            <div className="grid gap-3">
              {myMissions.map((m) => (
                <MissionCard key={m.id} mission={m} onClaim={() => claimM.mutate(m.id)} loading={claimM.isPending} />
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="ranking" className="mt-4">
          <RankingTable entries={rankingData?.ranking ?? []} myUserId={myRank?.user_id ?? null} accent={event.accent_color} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function StatBox({ icon, label, value }: { icon: React.ReactNode; label: string; value: number | string }) {
  return (
    <div className="rounded-xl border bg-card/60 backdrop-blur p-3">
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">{icon}{label}</div>
      <div className="text-2xl font-bold mt-1">{value}</div>
    </div>
  );
}

function MissionCard({ mission, onClaim, loading }: { mission: EventMission; onClaim: () => void; loading: boolean }) {
  const diff = DIFF_STYLE[mission.difficulty] ?? DIFF_STYLE.normal;
  const isDone = mission.status === "completed";
  const pct = useMemo(
    () => (isDone ? 100 : Math.min(100, (mission.progress / Math.max(1, mission.target)) * 100)),
    [mission.progress, mission.target, isDone],
  );

  return (
    <div
      className={cn(
        "relative rounded-xl border p-4 transition-all overflow-hidden",
        "bg-gradient-to-br from-card to-card/60",
        isDone ? "opacity-70 border-emerald-500/30" : "hover:border-primary/40",
        !isDone && diff.glow && `shadow-lg ${diff.glow}`,
      )}
    >
      <div className="flex gap-3">
        <div className="text-3xl shrink-0">{CAT_ICON[mission.category] ?? "✨"}</div>
        <div className="flex-1 min-w-0 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h3 className={cn("font-semibold text-sm md:text-base", isDone && "line-through")}>{mission.title}</h3>
              <p className="text-xs text-muted-foreground mt-0.5">{mission.description}</p>
            </div>
            <div className="flex flex-col items-end gap-1 shrink-0">
              <Badge className={cn("border", diff.color)} variant="outline">{diff.label}</Badge>
              <Badge variant="secondary" className="gap-1"><Zap className="size-3" />{mission.xp_reward}</Badge>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Progress value={pct} className="h-1.5 flex-1" />
            <span className="text-xs text-muted-foreground tabular-nums">
              {isDone ? "✓" : `${mission.progress}/${mission.target}`}
            </span>
          </div>
          <div className="flex justify-end">
            {isDone ? (
              <Badge variant="outline" className="gap-1 text-emerald-300 border-emerald-500/30">
                <CheckCircle2 className="size-3" /> Concluída
              </Badge>
            ) : (
              <Button size="sm" onClick={onClaim} disabled={loading}>
                {loading ? <Loader2 className="size-3 animate-spin mr-1" /> : <Award className="size-3 mr-1" />}
                Marcar concluída
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function RankingTable({
  entries,
  myUserId,
  accent,
}: {
  entries: Array<{ user_id: string; display_name: string | null; avatar_url: string | null; score: number; missions_done: number; rank: number }>;
  myUserId: string | null;
  accent: string;
}) {
  if (entries.length === 0) {
    return (
      <div className="border border-dashed rounded-xl p-10 text-center space-y-2">
        <Trophy className="size-8 mx-auto text-muted-foreground" />
        <p className="text-sm text-muted-foreground">Ninguém pontuou ainda. Seja o primeiro!</p>
      </div>
    );
  }
  return (
    <div className="rounded-2xl border bg-card/40 overflow-hidden">
      {entries.map((r) => {
        const isMe = r.user_id === myUserId;
        const isPodium = r.rank <= 3;
        const medal = r.rank === 1 ? "🥇" : r.rank === 2 ? "🥈" : r.rank === 3 ? "🥉" : null;
        return (
          <div
            key={r.user_id}
            className={cn(
              "flex items-center gap-3 px-4 py-3 border-b last:border-b-0 transition-colors",
              isMe && "bg-primary/10",
              isPodium && "bg-gradient-to-r from-amber-500/5 to-transparent",
            )}
          >
            <div className="w-10 text-center font-bold tabular-nums">
              {medal ?? <span className="text-muted-foreground">#{r.rank}</span>}
            </div>
            <div className="size-9 rounded-full bg-muted shrink-0 overflow-hidden flex items-center justify-center text-sm">
              {r.avatar_url ? (
                <img src={r.avatar_url} alt="" className="size-full object-cover" />
              ) : (
                (r.display_name ?? "?").slice(0, 1).toUpperCase()
              )}
            </div>
            <div className="flex-1 min-w-0">
              <div className="font-medium text-sm truncate flex items-center gap-2">
                {r.display_name ?? "Estudante"}
                {isMe && <Badge variant="secondary" className="text-[10px]">Você</Badge>}
              </div>
              <div className="text-xs text-muted-foreground flex items-center gap-2">
                <span className="inline-flex items-center gap-1"><Target className="size-3" />{r.missions_done}</span>
                <span className="inline-flex items-center gap-1"><TrendingUp className="size-3" />top</span>
              </div>
            </div>
            <div className="text-right">
              <div className="font-bold tabular-nums" style={isPodium ? { color: accent } : undefined}>{r.score}</div>
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground">XP</div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
