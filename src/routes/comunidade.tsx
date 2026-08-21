import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { RequireAuth } from "@/components/RequireAuth";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import {
  Sparkles, Users, MessageSquare, Plus, ArrowBigUp, ArrowBigDown, Bookmark,
  Flame, Loader2, Search, Hash, Trophy, HelpCircle, BookOpen, Flag,
} from "lucide-react";
import {
  listGroups, createGroup, joinGroup, leaveGroup,
  listPosts, createPost, votePost, toggleSavePost,
  listComments, createComment, reportContent,
  type CommunityPost, type CommunityGroup,
} from "@/lib/community.functions";

export const Route = createFileRoute("/comunidade")({
  head: () => ({
    meta: [
{ title: "Comunidade - PROVAZ" },
      { name: "description", content: "Participe dos grupos e fóruns de estudo do PROVAZ: tire dúvidas do ENEM, troque materiais e estude junto com outros alunos." },
      { property: "og:title", content: "Comunidade PROVAZ — grupos e fóruns de estudo do ENEM" },
      { property: "og:description", content: "Grupos por matéria, dúvidas respondidas e discussões entre estudantes do ENEM." },
      { property: "og:url", content: "https://provazpro.com/comunidade" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://provazpro.com/comunidade" }],
  }),
  component: () => (
    <RequireAuth>
      <CommunityPage />
    </RequireAuth>
  ),
});

const KIND_META: Record<string, { label: string; icon: typeof MessageSquare; color: string }> = {
  discussion: { label: "Discussão", icon: MessageSquare, color: "bg-primary/10 text-primary border-primary/30" },
  question: { label: "Dúvida", icon: HelpCircle, color: "bg-amber-500/10 text-amber-600 border-amber-500/30" },
  resource: { label: "Material", icon: BookOpen, color: "bg-emerald-500/10 text-emerald-600 border-emerald-500/30" },
  achievement: { label: "Conquista", icon: Trophy, color: "bg-fuchsia-500/10 text-fuchsia-600 border-fuchsia-500/30" },
};

function CommunityPage() {
  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="container max-w-6xl py-6 px-4">
        <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-medium mb-2">
              <Sparkles className="h-3 w-3" /> Moderada pela Zuri IA
            </div>
            <h1 className="text-3xl md:text-4xl font-bold">Comunidade</h1>
            <p className="text-muted-foreground mt-1">Grupos, dúvidas e conquistas dos estudantes.</p>
          </div>
          <div className="flex gap-2">
            <CreatePostDialog />
            <CreateGroupDialog />
          </div>
        </header>

        <Tabs defaultValue="feed" className="space-y-4">
          <TabsList>
            <TabsTrigger value="feed"><Flame className="h-4 w-4 mr-1" /> Feed</TabsTrigger>
            <TabsTrigger value="grupos"><Users className="h-4 w-4 mr-1" /> Grupos</TabsTrigger>
            <TabsTrigger value="salvos"><Bookmark className="h-4 w-4 mr-1" /> Salvos</TabsTrigger>
            <TabsTrigger value="meus"><Hash className="h-4 w-4 mr-1" /> Meus posts</TabsTrigger>
          </TabsList>
          <TabsContent value="feed"><FeedTab scope="feed" /></TabsContent>
          <TabsContent value="grupos"><GroupsTab /></TabsContent>
          <TabsContent value="salvos"><FeedTab scope="saved" /></TabsContent>
          <TabsContent value="meus"><FeedTab scope="mine" /></TabsContent>
        </Tabs>
      </main>
      <Footer />
    </div>
  );
}

// ============ FEED ============

function FeedTab({ scope }: { scope: "feed" | "saved" | "mine" }) {
  const [sort, setSort] = useState<"new" | "top">("new");
  const list = useServerFn(listPosts);
  const { data, isLoading } = useQuery({
    queryKey: ["community-posts", scope, sort],
    queryFn: () => list({ data: { scope, sort } }),
  });

  return (
    <div className="space-y-3">
      {scope === "feed" && (
        <div className="flex gap-2">
          <Button size="sm" variant={sort === "new" ? "default" : "outline"} onClick={() => setSort("new")}>
            Recentes
          </Button>
          <Button size="sm" variant={sort === "top" ? "default" : "outline"} onClick={() => setSort("top")}>
            Top
          </Button>
        </div>
      )}
      {isLoading ? (
        <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
      ) : !data?.posts.length ? (
        <Card className="p-10 text-center text-muted-foreground">
          {scope === "saved" ? "Nada salvo ainda." : scope === "mine" ? "Você ainda não postou." : "Nenhum post no feed."}
        </Card>
      ) : (
        data.posts.map((p) => <PostCard key={p.id} post={p} />)
      )}
    </div>
  );
}

export function PostCard({ post }: { post: CommunityPost }) {
  const qc = useQueryClient();
  const vote = useServerFn(votePost);
  const save = useServerFn(toggleSavePost);
  const [open, setOpen] = useState(false);
  const Kind = KIND_META[post.kind] ?? KIND_META.discussion;
  const KindIcon = Kind.icon;

  const voteM = useMutation({
    mutationFn: (value: -1 | 0 | 1) => vote({ data: { post_id: post.id, value } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["community-posts"] }),
  });
  const saveM = useMutation({
    mutationFn: () => save({ data: { post_id: post.id } }),
    onSuccess: (r) => {
      toast(r.saved ? "Salvo!" : "Removido dos salvos.");
      qc.invalidateQueries({ queryKey: ["community-posts"] });
    },
  });

  const onVote = (v: 1 | -1) => voteM.mutate(post.user_vote === v ? 0 : v);

  return (
    <Card className="p-4 hover:border-primary/40 transition-colors">
      <div className="flex gap-3">
        {/* Vote column */}
        <div className="flex flex-col items-center gap-1 pt-1">
          <button
            onClick={() => onVote(1)}
            className={`p-1 rounded hover:bg-primary/10 transition ${post.user_vote === 1 ? "text-primary" : "text-muted-foreground"}`}
            aria-label="Upvote"
          >
            <ArrowBigUp className="h-5 w-5" fill={post.user_vote === 1 ? "currentColor" : "none"} />
          </button>
          <span className="text-sm font-bold tabular-nums">{post.score}</span>
          <button
            onClick={() => onVote(-1)}
            className={`p-1 rounded hover:bg-destructive/10 transition ${post.user_vote === -1 ? "text-destructive" : "text-muted-foreground"}`}
            aria-label="Downvote"
          >
            <ArrowBigDown className="h-5 w-5" fill={post.user_vote === -1 ? "currentColor" : "none"} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground mb-1">
            <Badge variant="outline" className={Kind.color}>
              <KindIcon className="h-3 w-3 mr-1" /> {Kind.label}
            </Badge>
            {post.group ? (
              <Link
                to="/comunidade/g/$slug"
                params={{ slug: post.group.slug }}
                className="hover:text-primary font-medium"
              >
                {post.group.cover_emoji} {post.group.name}
              </Link>
            ) : null}
            <span>•</span>
            <span>{post.author?.display_name ?? "Aluno"}</span>
            <span>•</span>
            <span>{relative(post.created_at)}</span>
            {post.moderation_status === "flagged" && (
              <Badge variant="outline" className="bg-amber-500/10 text-amber-600 border-amber-500/30">
                ⚠ em revisão
              </Badge>
            )}
          </div>

          <button onClick={() => setOpen(true)} className="text-left w-full">
            <h3 className="font-semibold text-lg leading-tight mb-1">{post.title}</h3>
            {post.body ? <p className="text-sm text-muted-foreground line-clamp-3">{post.body}</p> : null}
          </button>

          {post.tags?.length ? (
            <div className="flex flex-wrap gap-1 mt-2">
              {post.tags.map((t) => (
                <Badge key={t} variant="secondary" className="text-xs">#{t}</Badge>
              ))}
            </div>
          ) : null}

          <div className="flex items-center gap-1 mt-3 text-xs">
            <Button variant="ghost" size="sm" onClick={() => setOpen(true)}>
              <MessageSquare className="h-3 w-3 mr-1" /> {post.comment_count} coment.
            </Button>
            <Button variant="ghost" size="sm" onClick={() => saveM.mutate()} disabled={saveM.isPending}>
              <Bookmark className={`h-3 w-3 mr-1 ${post.saved ? "fill-current text-primary" : ""}`} />
              {post.saved ? "Salvo" : "Salvar"}
            </Button>
            <ReportButton targetType="post" targetId={post.id} />
          </div>
        </div>
      </div>

      <PostDialog post={post} open={open} onOpenChange={setOpen} />
    </Card>
  );
}

// ============ POST DIALOG (with comments) ============

function PostDialog({ post, open, onOpenChange }: { post: CommunityPost; open: boolean; onOpenChange: (v: boolean) => void }) {
  const qc = useQueryClient();
  const list = useServerFn(listComments);
  const send = useServerFn(createComment);
  const [body, setBody] = useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["community-comments", post.id],
    queryFn: () => list({ data: { post_id: post.id } }),
    enabled: open,
  });

  const createM = useMutation({
    mutationFn: () => send({ data: { post_id: post.id, body: body.trim() } }),
    onSuccess: () => {
      setBody("");
      toast.success("Comentário publicado!");
      qc.invalidateQueries({ queryKey: ["community-comments", post.id] });
      qc.invalidateQueries({ queryKey: ["community-posts"] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Erro"),
  });

  const Kind = KIND_META[post.kind] ?? KIND_META.discussion;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-2 mb-2">
            <Badge variant="outline" className={Kind.color}>{Kind.label}</Badge>
            {post.group ? <span className="text-xs text-muted-foreground">em {post.group.name}</span> : null}
          </div>
          <DialogTitle className="text-2xl leading-tight">{post.title}</DialogTitle>
        </DialogHeader>

        {post.body ? <p className="text-sm whitespace-pre-wrap text-muted-foreground">{post.body}</p> : null}

        <div className="text-xs text-muted-foreground border-t pt-3">
          {post.author?.display_name ?? "Aluno"} • {relative(post.created_at)} • {post.score} pontos
        </div>

        {/* New comment */}
        <div className="space-y-2 border-t pt-4">
          <Label>Comentar</Label>
          <Textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={3}
            placeholder="Sua resposta… (a Zuri IA modera spam/toxicidade)"
            maxLength={4000}
          />
          <div className="flex justify-end">
            <Button size="sm" disabled={!body.trim() || createM.isPending} onClick={() => createM.mutate()}>
              {createM.isPending ? <Loader2 className="h-3 w-3 mr-1 animate-spin" /> : null}
              Publicar
            </Button>
          </div>
        </div>

        {/* Comments */}
        <div className="space-y-3 border-t pt-4">
          <div className="text-sm font-semibold">{post.comment_count} comentários</div>
          {isLoading ? (
            <Loader2 className="h-5 w-5 animate-spin text-primary mx-auto" />
          ) : !data?.comments.length ? (
            <p className="text-sm text-muted-foreground text-center py-4">Seja o primeiro a comentar.</p>
          ) : (
            data.comments.map((c) => (
              <div key={c.id} className="border-l-2 border-border pl-3 py-1">
                <div className="text-xs text-muted-foreground mb-1">
                  <strong className="text-foreground">{c.author?.display_name ?? "Aluno"}</strong> • {relative(c.created_at)}
                </div>
                <p className="text-sm whitespace-pre-wrap">{c.body}</p>
                <div className="mt-1">
                  <ReportButton targetType="comment" targetId={c.id} />
                </div>
              </div>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ============ GROUPS ============

function GroupsTab() {
  const [search, setSearch] = useState("");
  const list = useServerFn(listGroups);
  const { data, isLoading } = useQuery({
    queryKey: ["community-groups", search],
    queryFn: () => list({ data: { search: search || undefined } }),
  });

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar grupo…"
          className="pl-9"
        />
      </div>
      {isLoading ? (
        <Loader2 className="h-6 w-6 animate-spin text-primary mx-auto" />
      ) : !data?.groups.length ? (
        <Card className="p-10 text-center text-muted-foreground">
          Nenhum grupo ainda. <strong>Crie o primeiro!</strong>
        </Card>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {data.groups.map((g) => <GroupCard key={g.id} group={g} />)}
        </div>
      )}
    </div>
  );
}

function GroupCard({ group }: { group: CommunityGroup & { joined?: boolean } }) {
  const qc = useQueryClient();
  const join = useServerFn(joinGroup);
  const leave = useServerFn(leaveGroup);
  const joinM = useMutation({
    mutationFn: () => (group.joined ? leave({ data: { group_id: group.id } }) : join({ data: { group_id: group.id } })),
    onSuccess: () => {
      toast(group.joined ? "Saiu do grupo." : "Bem-vindo ao grupo! 🎉");
      qc.invalidateQueries({ queryKey: ["community-groups"] });
    },
  });
  return (
    <Card className="p-4 hover:border-primary/40 transition-colors">
      <Link to="/comunidade/g/$slug" params={{ slug: group.slug }} className="block">
        <div className="text-3xl mb-2">{group.cover_emoji ?? "📚"}</div>
        <h3 className="font-semibold leading-tight flex items-center gap-1">
          {group.name}
          {group.is_official ? <Badge variant="outline" className="text-xs">Oficial</Badge> : null}
        </h3>
        {group.description ? (
          <p className="text-xs text-muted-foreground line-clamp-2 mt-1">{group.description}</p>
        ) : null}
        <div className="text-xs text-muted-foreground mt-3 flex gap-3">
          <span><Users className="h-3 w-3 inline mr-1" /> {group.member_count}</span>
          <span><MessageSquare className="h-3 w-3 inline mr-1" /> {group.post_count}</span>
        </div>
      </Link>
      <Button
        size="sm"
        variant={group.joined ? "outline" : "default"}
        className="w-full mt-3"
        onClick={() => joinM.mutate()}
        disabled={joinM.isPending}
      >
        {group.joined ? "Sair" : "Entrar"}
      </Button>
    </Card>
  );
}

// ============ CREATE DIALOGS ============

function CreatePostDialog({ defaultGroupId }: { defaultGroupId?: string | null }) {
  const qc = useQueryClient();
  const create = useServerFn(createPost);
  const groupsFn = useServerFn(listGroups);
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [kind, setKind] = useState<"discussion" | "question" | "resource" | "achievement">("discussion");
  const [groupId, setGroupId] = useState<string>(defaultGroupId ?? "none");

  const { data: gd } = useQuery({
    queryKey: ["community-groups", "joined"],
    queryFn: () => groupsFn({ data: { joinedOnly: true } }),
    enabled: open,
  });

  const createM = useMutation({
    mutationFn: () =>
      create({
        data: {
          title: title.trim(),
          body: body.trim() || undefined,
          kind,
          group_id: groupId && groupId !== "none" ? groupId : null,
        },
      }),
    onSuccess: (r) => {
      if (r.moderation.status === "flagged") {
        toast.warning("Post publicado, mas marcado para revisão pela Zuri IA.");
      } else {
        toast.success("Publicado! +10 XP 🔥");
      }
      setOpen(false);
      setTitle(""); setBody(""); setKind("discussion");
      qc.invalidateQueries({ queryKey: ["community-posts"] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Erro"),
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button><Plus className="h-4 w-4 mr-1" /> Postar</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Novo post</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div>
            <Label>Tipo</Label>
            <div className="flex gap-2 mt-1 flex-wrap">
              {(["discussion", "question", "resource", "achievement"] as const).map((k) => {
                const K = KIND_META[k]; const I = K.icon;
                return (
                  <Button key={k} type="button" size="sm" variant={kind === k ? "default" : "outline"} onClick={() => setKind(k)}>
                    <I className="h-3 w-3 mr-1" /> {K.label}
                  </Button>
                );
              })}
            </div>
          </div>
          <div>
            <Label>Grupo (opcional)</Label>
            <Select value={groupId} onValueChange={setGroupId}>
              <SelectTrigger><SelectValue placeholder="Feed geral" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Feed geral (público)</SelectItem>
                {gd?.groups.map((g) => (
                  <SelectItem key={g.id} value={g.id}>{g.cover_emoji} {g.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Título</Label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={160} placeholder="Pergunte ou compartilhe…" />
          </div>
          <div>
            <Label>Conteúdo</Label>
            <Textarea value={body} onChange={(e) => setBody(e.target.value)} rows={5} maxLength={8000} placeholder="Detalhes (opcional)" />
            <p className="text-xs text-muted-foreground mt-1">A Zuri IA modera spam, toxicidade e ofensas.</p>
          </div>
        </div>
        <DialogFooter>
          <Button onClick={() => createM.mutate()} disabled={title.trim().length < 3 || createM.isPending}>
            {createM.isPending ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : null}
            Publicar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export { CreatePostDialog };

function CreateGroupDialog() {
  const qc = useQueryClient();
  const create = useServerFn(createGroup);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<"geral" | "materia" | "curso" | "faculdade">("materia");
  const [emoji, setEmoji] = useState("📚");

  const createM = useMutation({
    mutationFn: () =>
      create({
        data: {
          name: name.trim(),
          description: description.trim() || undefined,
          category,
          cover_emoji: emoji,
        },
      }),
    onSuccess: () => {
      toast.success("Grupo criado! 🎉");
      setOpen(false);
      setName(""); setDescription("");
      qc.invalidateQueries({ queryKey: ["community-groups"] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Erro"),
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline"><Users className="h-4 w-4 mr-1" /> Criar grupo</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Criar grupo</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div className="flex gap-2">
            <div className="w-20">
              <Label>Ícone</Label>
              <Input value={emoji} onChange={(e) => setEmoji(e.target.value.slice(0, 4))} className="text-center text-xl" />
            </div>
            <div className="flex-1">
              <Label>Nome *</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="Ex: Matemática ENEM" />
            </div>
          </div>
          <div>
            <Label>Categoria</Label>
            <Select value={category} onValueChange={(v) => setCategory(v as typeof category)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="materia">Matéria</SelectItem>
                <SelectItem value="curso">Curso desejado</SelectItem>
                <SelectItem value="faculdade">Faculdade</SelectItem>
                <SelectItem value="geral">Geral</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Descrição</Label>
            <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} maxLength={400} />
          </div>
        </div>
        <DialogFooter>
          <Button onClick={() => createM.mutate()} disabled={name.trim().length < 3 || createM.isPending}>
            {createM.isPending ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : null}
            Criar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ============ REPORT ============

function ReportButton({ targetType, targetId }: { targetType: "post" | "comment"; targetId: string }) {
  const report = useServerFn(reportContent);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("spam");
  const [details, setDetails] = useState("");

  const mutate = useMutation({
    mutationFn: () =>
      report({
        data: { target_type: targetType, target_id: targetId, reason, details: details.trim() || undefined },
      }),
    onSuccess: () => {
      toast.success("Denúncia enviada. Obrigado!");
      setOpen(false);
      setDetails("");
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Erro"),
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-destructive">
          <Flag className="h-3 w-3 mr-1" /> Denunciar
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Denunciar conteúdo</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div>
            <Label>Motivo</Label>
            <Select value={reason} onValueChange={setReason}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="spam">Spam</SelectItem>
                <SelectItem value="ofensivo">Ofensivo</SelectItem>
                <SelectItem value="assedio">Assédio</SelectItem>
                <SelectItem value="conteudo-impróprio">Conteúdo impróprio</SelectItem>
                <SelectItem value="outro">Outro</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Detalhes (opcional)</Label>
            <Textarea value={details} onChange={(e) => setDetails(e.target.value)} rows={3} maxLength={500} />
          </div>
        </div>
        <DialogFooter>
          <Button onClick={() => mutate.mutate()} disabled={mutate.isPending}>Enviar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ============ utils ============

function relative(iso: string): string {
  const d = new Date(iso).getTime();
  const diff = (Date.now() - d) / 1000;
  if (diff < 60) return "agora";
  if (diff < 3600) return `${Math.floor(diff / 60)}min`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h`;
  if (diff < 2592000) return `${Math.floor(diff / 86400)}d`;
  return new Date(iso).toLocaleDateString("pt-BR");
}
