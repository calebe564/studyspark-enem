import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  Users, Heart, MessageCircle, Send, Sparkles, Flame,
  Trophy, Target, BookOpen, Plus, TrendingUp, Crown,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { useStudyPlan } from "@/hooks/useStudyPlan";

export const Route = createFileRoute("/comunidade")({
  component: ComunidadePage,
  head: () => ({
    meta: [
      { title: "Comunidade | Bom Estudo" },
      { name: "description", content: "Conecte-se com outros alunos: grupos de estudo, feed de progresso, desafios e ranking social." },
    ],
  }),
});

type Post = {
  id: string;
  author: string;
  initials: string;
  level: number;
  time: string;
  content: string;
  type: "progresso" | "duvida" | "conquista";
  likes: number;
  comments: Comment[];
  liked?: boolean;
};
type Comment = { id: string; author: string; initials: string; content: string };

type Group = {
  id: string;
  name: string;
  subject: string;
  members: number;
  description: string;
  gradient: string;
  joined?: boolean;
};

type Challenge = {
  id: string;
  title: string;
  description: string;
  reward: string;
  progress: number;
  total: number;
  participants: number;
  icon: typeof Target;
  gradient: string;
};

const SEED_POSTS: Post[] = [
  { id: "p1", author: "Marina Silva", initials: "MS", level: 12, time: "2h", type: "conquista",
    content: "Acabei de desbloquear a conquista 'Streak de 7 dias'! 🔥 Quem mais está mantendo a sequência?",
    likes: 24, comments: [
      { id: "c1", author: "João P.", initials: "JP", content: "Tô há 12 dias! Bora juntos 💪" },
    ],
  },
  { id: "p2", author: "Carlos Eduardo", initials: "CE", level: 8, time: "5h", type: "duvida",
    content: "Alguém pode me explicar interpretação de gráficos em função quadrática? Tô travado nessa parte 😅",
    likes: 11, comments: [
      { id: "c2", author: "Ana L.", initials: "AL", content: "Tem uma aula ótima sobre isso, te mando o link!" },
      { id: "c3", author: "Pedro R.", initials: "PR", content: "Foca em identificar o vértice primeiro" },
    ],
  },
  { id: "p3", author: "Beatriz Costa", initials: "BC", level: 18, time: "1d", type: "progresso",
    content: "Bati 80% no último simulado! 🎯 Estudo todo dia 2h e tá fazendo diferença. Não desistam!",
    likes: 47, comments: [],
  },
];

const GROUPS: Group[] = [
  { id: "g1", name: "Matemática Insana", subject: "Matemática", members: 1284, description: "Resolução de questões e dúvidas diárias.", gradient: "from-blue-500 to-cyan-500", joined: true },
  { id: "g2", name: "Redação Nota 1000", subject: "Redação", members: 2103, description: "Correções entre alunos e modelos de redação.", gradient: "from-fuchsia-500 to-pink-500" },
  { id: "g3", name: "Ciências da Natureza", subject: "Ciências", members: 876, description: "Física, química e biologia integradas.", gradient: "from-emerald-500 to-teal-500" },
  { id: "g4", name: "Humanas em Foco", subject: "Humanas", members: 1542, description: "História, geografia, filosofia e sociologia.", gradient: "from-amber-500 to-orange-500" },
  { id: "g5", name: "Linguagens & Literatura", subject: "Linguagens", members: 967, description: "Interpretação, gramática e literatura.", gradient: "from-purple-500 to-violet-500" },
  { id: "g6", name: "Véspera ENEM 2026", subject: "Geral", members: 4521, description: "Reta final: dicas, mentorias e apoio.", gradient: "from-red-500 via-orange-500 to-yellow-500" },
];

const CHALLENGES: Challenge[] = [
  { id: "ch1", title: "Maratona de 100 questões", description: "Resolva 100 questões esta semana", reward: "+500 XP", progress: 67, total: 100, participants: 842, icon: Target, gradient: "from-blue-500 to-cyan-500" },
  { id: "ch2", title: "Streak de Ferro", description: "Estude 7 dias seguidos sem falhar", reward: "Badge Lendária", progress: 4, total: 7, participants: 1203, icon: Flame, gradient: "from-orange-500 to-red-500" },
  { id: "ch3", title: "Redação Semanal", description: "Envie 1 redação até domingo", reward: "+300 XP", progress: 0, total: 1, participants: 567, icon: BookOpen, gradient: "from-fuchsia-500 to-pink-500" },
];

const TOP_USERS = [
  { name: "Beatriz Costa", initials: "BC", xp: 18420, badge: "👑" },
  { name: "Lucas Mendes", initials: "LM", xp: 16780, badge: "🥈" },
  { name: "Marina Silva", initials: "MS", xp: 15330, badge: "🥉" },
  { name: "Felipe Souza", initials: "FS", xp: 14012, badge: "🔥" },
  { name: "Ana Lima", initials: "AL", xp: 13455, badge: "⚡" },
];

const TYPE_META: Record<Post["type"], { label: string; color: string }> = {
  progresso: { label: "Progresso", color: "bg-emerald-500/20 text-emerald-600 dark:text-emerald-400" },
  duvida: { label: "Dúvida", color: "bg-blue-500/20 text-blue-600 dark:text-blue-400" },
  conquista: { label: "Conquista", color: "bg-amber-500/20 text-amber-600 dark:text-amber-400" },
};

const STORAGE = "bomestudo:community:v1";

function ComunidadePage() {
  const { plan } = useStudyPlan();
  const [posts, setPosts] = useState<Post[]>(SEED_POSTS);
  const [groups, setGroups] = useState<Group[]>(GROUPS);
  const [newPost, setNewPost] = useState("");
  const [postType, setPostType] = useState<Post["type"]>("progresso");
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE);
      if (raw) {
        const data = JSON.parse(raw);
        if (data.posts) setPosts(data.posts);
        if (data.groups) setGroups(data.groups);
      }
    } catch {}
  }, []);

  useEffect(() => {
    try { localStorage.setItem(STORAGE, JSON.stringify({ posts, groups })); } catch {}
  }, [posts, groups]);

  const userLevel = plan?.userLevel ?? 1;
  const userInitials = "VC";

  const stats = useMemo(() => ({
    posts: posts.length,
    groups: groups.filter(g => g.joined).length,
    likes: posts.reduce((s, p) => s + p.likes, 0),
  }), [posts, groups]);

  const publish = () => {
    const text = newPost.trim();
    if (!text) return;
    setPosts([{
      id: `p${Date.now()}`, author: "Você", initials: userInitials, level: userLevel,
      time: "agora", type: postType, content: text, likes: 0, comments: [], liked: false,
    }, ...posts]);
    setNewPost("");
  };

  const toggleLike = (id: string) => {
    setPosts(posts.map(p => p.id === id
      ? { ...p, liked: !p.liked, likes: p.likes + (p.liked ? -1 : 1) }
      : p));
  };

  const addComment = (id: string) => {
    const text = (commentDrafts[id] ?? "").trim();
    if (!text) return;
    setPosts(posts.map(p => p.id === id
      ? { ...p, comments: [...p.comments, { id: `c${Date.now()}`, author: "Você", initials: userInitials, content: text }] }
      : p));
    setCommentDrafts({ ...commentDrafts, [id]: "" });
  };

  const toggleJoin = (id: string) => {
    setGroups(groups.map(g => g.id === id ? { ...g, joined: !g.joined, members: g.members + (g.joined ? -1 : 1) } : g));
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        {/* Hero */}
        <section className="relative overflow-hidden rounded-3xl border border-border/60 p-8 mb-8 bg-gradient-to-br from-primary/15 via-fuchsia-500/10 to-cyan-500/10">
          <div className="absolute -top-20 -right-20 w-64 h-64 rounded-full bg-fuchsia-500/20 blur-3xl" />
          <div className="absolute -bottom-20 -left-20 w-64 h-64 rounded-full bg-primary/20 blur-3xl" />
          <div className="relative flex flex-col md:flex-row md:items-end md:justify-between gap-6">
            <div>
              <Badge className="bg-background/60 backdrop-blur text-foreground border border-border">
                <Users className="w-3.5 h-3.5 mr-1" /> Comunidade
              </Badge>
              <h1 className="font-display text-4xl md:text-5xl font-bold mt-3">
                Estude <span className="text-gradient">junto</span>, evolua mais rápido
              </h1>
              <p className="text-muted-foreground mt-2 max-w-xl">
                Compartilhe progresso, tire dúvidas e participe de desafios com milhares de alunos.
              </p>
            </div>
            <div className="flex gap-3">
              <Card className="px-4 py-3 bg-background/70 backdrop-blur border-border/60">
                <div className="text-xs text-muted-foreground">Posts</div>
                <div className="font-display font-bold text-xl">{stats.posts}</div>
              </Card>
              <Card className="px-4 py-3 bg-background/70 backdrop-blur border-border/60">
                <div className="text-xs text-muted-foreground">Grupos</div>
                <div className="font-display font-bold text-xl">{stats.groups}</div>
              </Card>
              <Card className="px-4 py-3 bg-background/70 backdrop-blur border-border/60">
                <div className="text-xs text-muted-foreground">Curtidas</div>
                <div className="font-display font-bold text-xl">{stats.likes}</div>
              </Card>
            </div>
          </div>
        </section>

        <div className="grid lg:grid-cols-[1fr_320px] gap-6">
          {/* Main feed */}
          <div className="space-y-6">
            <Tabs defaultValue="feed">
              <TabsList className="w-full grid grid-cols-3">
                <TabsTrigger value="feed">Feed</TabsTrigger>
                <TabsTrigger value="grupos">Grupos</TabsTrigger>
                <TabsTrigger value="desafios">Desafios</TabsTrigger>
              </TabsList>

              {/* FEED */}
              <TabsContent value="feed" className="space-y-4 mt-4">
                <Card className="p-4 border-border/60">
                  <div className="flex gap-3">
                    <div className="w-10 h-10 rounded-full bg-gradient-cta flex items-center justify-center text-white font-bold text-sm flex-shrink-0">
                      {userInitials}
                    </div>
                    <div className="flex-1 space-y-3">
                      <Textarea
                        value={newPost}
                        onChange={(e) => setNewPost(e.target.value)}
                        placeholder="Compartilhe seu progresso, dúvida ou conquista..."
                        className="resize-none min-h-[80px] border-border/60"
                      />
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <div className="flex gap-2">
                          {(Object.keys(TYPE_META) as Post["type"][]).map(t => (
                            <button
                              key={t}
                              onClick={() => setPostType(t)}
                              className={`text-xs px-3 py-1 rounded-full border transition-all ${
                                postType === t
                                  ? `${TYPE_META[t].color} border-transparent font-semibold`
                                  : "border-border text-muted-foreground hover:bg-muted"
                              }`}
                            >
                              {TYPE_META[t].label}
                            </button>
                          ))}
                        </div>
                        <Button onClick={publish} disabled={!newPost.trim()} size="sm" className="bg-gradient-cta">
                          <Send className="w-4 h-4 mr-1" /> Publicar
                        </Button>
                      </div>
                    </div>
                  </div>
                </Card>

                {posts.map(post => (
                  <Card key={post.id} className="p-5 border-border/60 hover:border-primary/40 transition-colors">
                    <div className="flex items-start gap-3">
                      <div className="w-11 h-11 rounded-full bg-gradient-to-br from-primary to-fuchsia-500 flex items-center justify-center text-white font-bold text-sm flex-shrink-0">
                        {post.initials}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold">{post.author}</span>
                          <Badge variant="outline" className="text-[10px]">Nv. {post.level}</Badge>
                          <Badge className={`text-[10px] border-0 ${TYPE_META[post.type].color}`}>
                            {TYPE_META[post.type].label}
                          </Badge>
                          <span className="text-xs text-muted-foreground">· {post.time}</span>
                        </div>
                        <p className="mt-2 text-sm leading-relaxed">{post.content}</p>

                        <div className="flex items-center gap-1 mt-3 -ml-2">
                          <Button
                            variant="ghost" size="sm"
                            onClick={() => toggleLike(post.id)}
                            className={post.liked ? "text-red-500" : ""}
                          >
                            <Heart className={`w-4 h-4 mr-1 ${post.liked ? "fill-current" : ""}`} />
                            {post.likes}
                          </Button>
                          <Button variant="ghost" size="sm">
                            <MessageCircle className="w-4 h-4 mr-1" />
                            {post.comments.length}
                          </Button>
                        </div>

                        {post.comments.length > 0 && (
                          <div className="mt-3 space-y-2 pl-3 border-l-2 border-border/60">
                            {post.comments.map(c => (
                              <div key={c.id} className="flex gap-2 text-sm">
                                <div className="w-7 h-7 rounded-full bg-muted flex items-center justify-center text-[10px] font-bold flex-shrink-0">
                                  {c.initials}
                                </div>
                                <div className="bg-muted/50 rounded-lg px-3 py-1.5 flex-1">
                                  <div className="font-medium text-xs">{c.author}</div>
                                  <div className="text-sm">{c.content}</div>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}

                        <div className="mt-3 flex gap-2">
                          <Input
                            placeholder="Comentar..."
                            value={commentDrafts[post.id] ?? ""}
                            onChange={(e) => setCommentDrafts({ ...commentDrafts, [post.id]: e.target.value })}
                            onKeyDown={(e) => e.key === "Enter" && addComment(post.id)}
                            className="h-9 text-sm"
                          />
                          <Button size="sm" variant="outline" onClick={() => addComment(post.id)}>
                            <Send className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  </Card>
                ))}
              </TabsContent>

              {/* GRUPOS */}
              <TabsContent value="grupos" className="mt-4">
                <div className="grid sm:grid-cols-2 gap-4">
                  {groups.map(g => (
                    <Card key={g.id} className="overflow-hidden border-border/60 hover:scale-[1.02] transition-transform">
                      <div className={`h-20 bg-gradient-to-br ${g.gradient} relative`}>
                        <div className="absolute inset-0 bg-black/10" />
                        <Users className="absolute right-4 top-4 w-8 h-8 text-white/60" />
                      </div>
                      <div className="p-4">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="font-display font-bold">{g.name}</h3>
                            <Badge variant="outline" className="text-[10px] mt-1">{g.subject}</Badge>
                          </div>
                        </div>
                        <p className="text-sm text-muted-foreground mt-2">{g.description}</p>
                        <div className="flex items-center justify-between mt-4">
                          <span className="text-xs text-muted-foreground flex items-center gap-1">
                            <Users className="w-3 h-3" /> {g.members.toLocaleString("pt-BR")} membros
                          </span>
                          <Button
                            size="sm"
                            variant={g.joined ? "outline" : "default"}
                            onClick={() => toggleJoin(g.id)}
                            className={!g.joined ? "bg-gradient-cta" : ""}
                          >
                            {g.joined ? "Participando" : <><Plus className="w-3.5 h-3.5 mr-1" /> Entrar</>}
                          </Button>
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>
              </TabsContent>

              {/* DESAFIOS */}
              <TabsContent value="desafios" className="space-y-4 mt-4">
                {CHALLENGES.map(c => {
                  const Icon = c.icon;
                  const pct = Math.round((c.progress / c.total) * 100);
                  return (
                    <Card key={c.id} className="p-5 border-border/60 relative overflow-hidden">
                      <div className={`absolute -top-10 -right-10 w-32 h-32 rounded-full bg-gradient-to-br ${c.gradient} opacity-20 blur-2xl`} />
                      <div className="relative flex items-start gap-4">
                        <div className={`w-14 h-14 rounded-2xl bg-gradient-to-br ${c.gradient} flex items-center justify-center text-white shadow-lg flex-shrink-0`}>
                          <Icon className="w-7 h-7" />
                        </div>
                        <div className="flex-1">
                          <div className="flex items-start justify-between gap-2 flex-wrap">
                            <div>
                              <h3 className="font-display font-bold text-lg">{c.title}</h3>
                              <p className="text-sm text-muted-foreground">{c.description}</p>
                            </div>
                            <Badge className="bg-gradient-cta text-white border-0">
                              <Sparkles className="w-3 h-3 mr-1" /> {c.reward}
                            </Badge>
                          </div>
                          <div className="mt-3">
                            <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
                              <span>{c.progress} / {c.total}</span>
                              <span>{c.participants.toLocaleString("pt-BR")} participantes</span>
                            </div>
                            <Progress value={pct} className="h-2" />
                          </div>
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </TabsContent>
            </Tabs>
          </div>

          {/* Sidebar */}
          <aside className="space-y-4">
            <Card className="p-5 border-border/60 bg-gradient-to-br from-amber-500/10 via-orange-500/5 to-transparent">
              <div className="flex items-center gap-2 mb-4">
                <Trophy className="w-5 h-5 text-amber-500" />
                <h3 className="font-display font-bold">Top da Semana</h3>
              </div>
              <div className="space-y-3">
                {TOP_USERS.map((u, i) => (
                  <div key={u.name} className="flex items-center gap-3">
                    <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${
                      i === 0 ? "bg-gradient-to-br from-yellow-400 to-amber-600 text-white" :
                      i === 1 ? "bg-gradient-to-br from-slate-300 to-slate-500 text-white" :
                      i === 2 ? "bg-gradient-to-br from-orange-400 to-orange-600 text-white" :
                      "bg-muted text-muted-foreground"
                    }`}>
                      {i === 0 ? <Crown className="w-3.5 h-3.5" /> : i + 1}
                    </div>
                    <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center text-xs font-bold">
                      {u.initials}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium truncate">{u.name}</div>
                      <div className="text-xs text-muted-foreground">{u.xp.toLocaleString("pt-BR")} XP {u.badge}</div>
                    </div>
                  </div>
                ))}
              </div>
              <Button variant="outline" size="sm" className="w-full mt-4" asChild>
                <Link to="/ranking">Ver ranking completo</Link>
              </Button>
            </Card>

            <Card className="p-5 border-border/60">
              <div className="flex items-center gap-2 mb-3">
                <TrendingUp className="w-5 h-5 text-primary" />
                <h3 className="font-display font-bold">Em alta</h3>
              </div>
              <div className="space-y-2 text-sm">
                {["#redacao1000", "#enem2026", "#funcoes", "#interpretacao", "#streak30dias"].map(t => (
                  <div key={t} className="flex items-center justify-between hover:bg-muted/50 rounded-lg px-2 py-1.5 cursor-pointer transition-colors">
                    <span className="text-primary font-medium">{t}</span>
                    <span className="text-xs text-muted-foreground">{Math.floor(Math.random() * 900 + 100)} posts</span>
                  </div>
                ))}
              </div>
            </Card>

            <Card className="p-5 border-border/60 bg-gradient-to-br from-primary/10 to-fuchsia-500/10 text-center">
              <Sparkles className="w-8 h-8 mx-auto text-primary mb-2" />
              <h3 className="font-display font-bold">Convide amigos</h3>
              <p className="text-xs text-muted-foreground mt-1 mb-3">Estudar junto rende +20% XP em desafios</p>
              <Button size="sm" className="w-full bg-gradient-cta">Convidar</Button>
            </Card>
          </aside>
        </div>
      </main>
    </div>
  );
}
