import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Heart, Lock, Check, Crown, Flame, Trophy, Sparkles, ArrowLeft } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import {
  AVATARS, CATEGORIES, type AvatarCategory, type Avatar,
  isAvatarUnlocked, unlockHint,
} from "@/lib/avatars";
import { getAvatarState, selectAvatar, toggleFavoriteAvatar } from "@/lib/avatars.functions";

export const Route = createFileRoute("/avatares")({
  head: () => ({
    meta: [
      { title: "Avatares — Norta Academy" },
      { name: "description", content: "Sistema de avatares com categorias, favoritos e desbloqueáveis por XP, ranking e premium." },
    ],
  }),
  component: AvataresPage,
});

type Filter = "todos" | "favoritos" | AvatarCategory;

function AvataresPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const fetchState = useServerFn(getAvatarState);
  const doSelect = useServerFn(selectAvatar);
  const doFav = useServerFn(toggleFavoriteAvatar);

  const [filter, setFilter] = useState<Filter>("todos");
  const [preview, setPreview] = useState<Avatar | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["avatar-state"],
    queryFn: () => fetchState(),
    enabled: !!user,
    staleTime: 30_000,
  });

  const selectMut = useMutation({
    mutationFn: (avatarId: string) => doSelect({ data: { avatarId } }),
    onSuccess: (_, avatarId) => {
      qc.setQueryData(["avatar-state"], (old: any) => old && { ...old, selectedAvatar: avatarId });
      toast.success("Avatar atualizado!");
    },
    onError: (e: any) => toast.error(e?.message ?? "Erro ao trocar avatar"),
  });

  const favMut = useMutation({
    mutationFn: (avatarId: string) => doFav({ data: { avatarId } }),
    onSuccess: (res, avatarId) => {
      qc.setQueryData(["avatar-state"], (old: any) => {
        if (!old) return old;
        const set = new Set<string>(old.favorites ?? []);
        if (res.favorited) set.add(avatarId); else set.delete(avatarId);
        return { ...old, favorites: Array.from(set) };
      });
    },
  });

  const ctx = useMemo(() => ({
    level: data?.level ?? 1,
    streak: data?.streak ?? 0,
    weeklyPosition: data?.weeklyPosition ?? null,
    isPremium: data?.isPremium ?? false,
  }), [data]);

  const favs = useMemo(() => new Set(data?.favorites ?? []), [data]);

  const filtered = useMemo(() => {
    if (filter === "todos") return AVATARS;
    if (filter === "favoritos") return AVATARS.filter((a) => favs.has(a.id));
    return AVATARS.filter((a) => a.category === filter);
  }, [filter, favs]);

  const selectedAvatar = useMemo(
    () => AVATARS.find((a) => a.id === (data?.selectedAvatar)) ?? AVATARS[0],
    [data?.selectedAvatar],
  );

  if (!loading && !user) {
    navigate({ to: "/auth", search: { redirect: "/avatares" } as any });
    return null;
  }

  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      {/* Hero */}
      <section className="relative overflow-hidden border-b border-border/40 bg-gradient-to-br from-violet-950/40 via-background to-cyan-950/30">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(168,85,247,0.18),transparent_60%),radial-gradient(circle_at_70%_80%,rgba(34,211,238,0.12),transparent_60%)]" />
        <div className="container mx-auto px-4 py-10 relative">
          <Link to="/perfil" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-4">
            <ArrowLeft className="h-4 w-4" /> Voltar ao perfil
          </Link>
          <div className="flex flex-col md:flex-row items-start md:items-center gap-6">
            <AvatarTile avatar={selectedAvatar} size="xl" glow active />
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-2">
                <Sparkles className="h-4 w-4 text-fuchsia-400" />
                <span className="text-xs uppercase tracking-widest text-fuchsia-300/80">Sua identidade</span>
              </div>
              <h1 className="text-3xl md:text-4xl font-bold tracking-tight">{selectedAvatar.name}</h1>
              <p className="text-muted-foreground mt-1">
                Categoria: <span className="text-foreground/90 capitalize">{selectedAvatar.category}</span>
              </p>
              <div className="flex flex-wrap gap-2 mt-4">
                <Stat icon={Trophy} label={`Nível ${ctx.level}`} />
                <Stat icon={Flame} label={`${ctx.streak}d streak`} />
                <Stat icon={Crown} label={ctx.weeklyPosition ? `#${ctx.weeklyPosition} semanal` : "Sem rank semanal"} />
                {ctx.isPremium && <Stat icon={Sparkles} label="Premium" highlight />}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="container mx-auto px-4 py-8">
        {/* Filtros */}
        <Tabs value={filter} onValueChange={(v) => setFilter(v as Filter)}>
          <TabsList className="flex flex-wrap h-auto gap-1 bg-muted/40 p-1">
            <TabsTrigger value="todos">Todos</TabsTrigger>
            <TabsTrigger value="favoritos" className="gap-1">
              <Heart className="h-3.5 w-3.5" /> Favoritos
            </TabsTrigger>
            {CATEGORIES.map((c) => (
              <TabsTrigger key={c.id} value={c.id} className="gap-1">
                <span>{c.emoji}</span> {c.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>

        {/* Grid */}
        {isLoading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4 mt-6">
            {Array.from({ length: 12 }).map((_, i) => (
              <Skeleton key={i} className="aspect-square rounded-2xl" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <Card className="p-10 text-center mt-6 border-dashed">
            <Heart className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
            <p className="text-muted-foreground">Nenhum avatar nesta lista ainda.</p>
          </Card>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4 mt-6">
            {filtered.map((a) => {
              const unlocked = isAvatarUnlocked(a, ctx);
              const selected = a.id === data?.selectedAvatar;
              const fav = favs.has(a.id);
              return (
                <button
                  key={a.id}
                  onClick={() => setPreview(a)}
                  className={`group relative rounded-2xl p-3 bg-card/40 border transition-all hover:-translate-y-0.5 hover:shadow-xl
                    ${selected ? "border-primary ring-2 ring-primary/50" : "border-border/50 hover:border-border"}`}
                >
                  <AvatarTile avatar={a} size="md" locked={!unlocked} />
                  <div className="mt-2 text-xs font-medium truncate">{a.name}</div>
                  {!unlocked && (
                    <div className="text-[10px] text-muted-foreground truncate">{unlockHint(a)}</div>
                  )}
                  <div className="absolute top-1.5 right-1.5 flex gap-1">
                    {selected && (
                      <span className="rounded-full bg-primary text-primary-foreground p-1">
                        <Check className="h-3 w-3" />
                      </span>
                    )}
                    <span
                      role="button"
                      onClick={(e) => { e.stopPropagation(); favMut.mutate(a.id); }}
                      className={`rounded-full p-1 transition-colors ${fav ? "bg-rose-500/90 text-white" : "bg-background/70 text-muted-foreground hover:text-rose-400"}`}
                    >
                      <Heart className={`h-3 w-3 ${fav ? "fill-current" : ""}`} />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Preview modal */}
      {preview && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end md:items-center justify-center p-4"
          onClick={() => setPreview(null)}
        >
          <Card
            className="w-full max-w-md p-6 relative animate-in fade-in slide-in-from-bottom-4"
            onClick={(e) => e.stopPropagation()}
          >
            <PreviewContent
              avatar={preview}
              ctx={ctx}
              selected={preview.id === data?.selectedAvatar}
              favorited={favs.has(preview.id)}
              onSelect={() => { selectMut.mutate(preview.id); setPreview(null); }}
              onFavorite={() => favMut.mutate(preview.id)}
              onClose={() => setPreview(null)}
            />
          </Card>
        </div>
      )}

      <Footer />
    </div>
  );
}

function PreviewContent({
  avatar, ctx, selected, favorited, onSelect, onFavorite, onClose,
}: {
  avatar: Avatar;
  ctx: { level: number; streak: number; weeklyPosition: number | null; isPremium: boolean };
  selected: boolean;
  favorited: boolean;
  onSelect: () => void;
  onFavorite: () => void;
  onClose: () => void;
}) {
  const unlocked = isAvatarUnlocked(avatar, ctx);
  const hint = unlockHint(avatar);
  return (
    <>
      <div className="flex flex-col items-center text-center">
        <AvatarTile avatar={avatar} size="xl" glow locked={!unlocked} />
        <h2 className="text-2xl font-bold mt-4">{avatar.name}</h2>
        <p className="text-sm text-muted-foreground capitalize">{avatar.category}</p>
        {hint && (
          <Badge variant={unlocked ? "default" : "secondary"} className="mt-3 gap-1">
            {unlocked ? <Check className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
            {hint}
          </Badge>
        )}
      </div>
      <div className="flex gap-2 mt-6">
        <Button variant="outline" className="flex-1 gap-2" onClick={onFavorite}>
          <Heart className={`h-4 w-4 ${favorited ? "fill-rose-500 text-rose-500" : ""}`} />
          {favorited ? "Favoritado" : "Favoritar"}
        </Button>
        <Button
          className="flex-1 gap-2"
          disabled={!unlocked || selected}
          onClick={onSelect}
        >
          {selected ? <><Check className="h-4 w-4" /> Em uso</> : unlocked ? "Usar este avatar" : "Bloqueado"}
        </Button>
      </div>
      <Button variant="ghost" size="sm" className="w-full mt-2" onClick={onClose}>
        Fechar
      </Button>
    </>
  );
}

function AvatarTile({
  avatar, size = "md", glow = false, locked = false, active = false,
}: {
  avatar: Avatar;
  size?: "md" | "xl";
  glow?: boolean;
  locked?: boolean;
  active?: boolean;
}) {
  const dim = size === "xl" ? "h-28 w-28 text-5xl" : "h-20 w-20 text-3xl";
  return (
    <div className="relative mx-auto" style={{ width: size === "xl" ? 112 : 80 }}>
      <div
        className={`${dim} rounded-2xl bg-gradient-to-br ${avatar.gradient} flex items-center justify-center
          ${glow ? "shadow-[0_0_40px_-5px] shadow-fuchsia-500/40" : ""}
          ${active ? `ring-4 ${avatar.ring}` : ""}
          ${locked ? "grayscale opacity-50" : ""}`}
      >
        <span>{avatar.emoji}</span>
      </div>
      {locked && (
        <div className="absolute inset-0 flex items-center justify-center rounded-2xl bg-black/40">
          <Lock className="h-6 w-6 text-white/90" />
        </div>
      )}
    </div>
  );
}

function Stat({ icon: Icon, label, highlight }: { icon: any; label: string; highlight?: boolean }) {
  return (
    <div
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs border
        ${highlight
          ? "bg-gradient-to-r from-amber-500/20 to-fuchsia-500/20 border-amber-400/40 text-amber-200"
          : "bg-muted/40 border-border/50 text-foreground/80"}`}
    >
      <Icon className="h-3.5 w-3.5" /> {label}
    </div>
  );
}
