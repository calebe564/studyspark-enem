import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { RequireAuth } from "@/components/RequireAuth";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { ArrowLeft, Users, MessageSquare, Loader2 } from "lucide-react";
import { getGroupBySlug, joinGroup, leaveGroup, listPosts } from "@/lib/community.functions";
import { PostCard, CreatePostDialog } from "./comunidade";

export const Route = createFileRoute("/comunidade/g/$slug")({
  head: ({ params }) => ({
    meta: [
      { title: `Grupo ${params.slug} — Comunidade Norta Academy` },
      { name: "description", content: `Discussões, dúvidas e materiais do grupo ${params.slug}.` },
    ],
  }),
  component: () => (
    <RequireAuth>
      <GroupPage />
    </RequireAuth>
  ),
});

function GroupPage() {
  const { slug } = Route.useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const getGroup = useServerFn(getGroupBySlug);
  const join = useServerFn(joinGroup);
  const leave = useServerFn(leaveGroup);
  const list = useServerFn(listPosts);

  const { data, isLoading, error } = useQuery({
    queryKey: ["community-group", slug],
    queryFn: () => getGroup({ data: { slug } }),
  });

  const groupId = data?.group?.id;
  const { data: postsData, isLoading: postsLoading } = useQuery({
    queryKey: ["community-posts", "group", groupId],
    queryFn: () => list({ data: { scope: "group", group_id: groupId!, sort: "new" } }),
    enabled: !!groupId,
  });

  const isMember = !!data?.membership;

  const joinM = useMutation({
    mutationFn: () =>
      isMember ? leave({ data: { group_id: groupId! } }) : join({ data: { group_id: groupId! } }),
    onSuccess: () => {
      toast(isMember ? "Saiu do grupo." : "Bem-vindo! 🎉");
      qc.invalidateQueries({ queryKey: ["community-group", slug] });
      qc.invalidateQueries({ queryKey: ["community-groups"] });
    },
  });

  if (isLoading) {
    return (
      <Shell>
        <div className="flex justify-center py-24"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
      </Shell>
    );
  }
  if (error || !data?.group) {
    return (
      <Shell>
        <Card className="p-10 text-center">
          <p className="text-muted-foreground mb-4">Grupo não encontrado.</p>
          <Button onClick={() => navigate({ to: "/comunidade" })}><ArrowLeft className="h-4 w-4 mr-1" /> Voltar</Button>
        </Card>
      </Shell>
    );
  }

  const g = data.group;

  return (
    <Shell>
      <Link to="/comunidade" className="inline-flex items-center text-sm text-muted-foreground hover:text-primary mb-4">
        <ArrowLeft className="h-4 w-4 mr-1" /> Comunidade
      </Link>

      <Card className="p-6 mb-6 bg-gradient-to-br from-primary/5 to-fuchsia-500/5 border-primary/20">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex gap-4">
            <div className="text-5xl">{g.cover_emoji ?? "📚"}</div>
            <div>
              <div className="flex items-center gap-2 mb-1">
                <h1 className="text-2xl md:text-3xl font-bold">{g.name}</h1>
                {g.is_official ? <Badge>Oficial</Badge> : null}
                <Badge variant="outline">{g.category}</Badge>
              </div>
              {g.description ? <p className="text-sm text-muted-foreground max-w-xl">{g.description}</p> : null}
              <div className="flex gap-4 mt-2 text-sm text-muted-foreground">
                <span><Users className="h-4 w-4 inline mr-1" /> {g.member_count} membros</span>
                <span><MessageSquare className="h-4 w-4 inline mr-1" /> {g.post_count} posts</span>
              </div>
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant={isMember ? "outline" : "default"} onClick={() => joinM.mutate()} disabled={joinM.isPending || !groupId}>
              {isMember ? "Sair" : "Entrar"}
            </Button>
            {isMember ? <CreatePostDialog defaultGroupId={g.id} /> : null}
          </div>
        </div>
      </Card>

      {postsLoading ? (
        <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
      ) : !postsData?.posts.length ? (
        <Card className="p-10 text-center text-muted-foreground">
          Nenhum post ainda. {isMember ? "Seja o primeiro!" : "Entre no grupo para postar."}
        </Card>
      ) : (
        <div className="space-y-3">
          {postsData.posts.map((p) => <PostCard key={p.id} post={p} />)}
        </div>
      )}
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="container max-w-4xl py-6 px-4">{children}</main>
      <Footer />
    </div>
  );
}
