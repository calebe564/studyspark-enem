import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { BookOpen, Loader2, PlayCircle } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { RequireAuth } from "@/components/RequireAuth";
import { Button } from "@/components/ui/button";
import { listMyCourses } from "@/lib/my-courses.functions";

export const Route = createFileRoute("/meus-cursos")({
  head: () => ({
    meta: [
      { title: "Meus cursos - PROVAZ" },
      { name: "description", content: "Assista aos cursos que você comprou no marketplace da Provaz." },
      { property: "og:title", content: "Meus cursos - PROVAZ" },
      { property: "og:description", content: "Seus cursos comprados, prontos para assistir." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => (
    <RequireAuth>
      <MeusCursos />
    </RequireAuth>
  ),
});

function MeusCursos() {
  const fn = useServerFn(listMyCourses);
  const q = useQuery({ queryKey: ["my-courses"], queryFn: () => fn() });
  const courses = q.data?.courses ?? [];
  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="container mx-auto max-w-6xl px-4 py-10">
        <h1 className="text-3xl font-bold tracking-tight">Meus cursos</h1>
        <p className="mt-2 text-muted-foreground">Os cursos que você comprou ficam aqui.</p>
        {q.isLoading ? (
          <div className="mt-10 flex justify-center"><Loader2 className="h-6 w-6 animate-spin" /></div>
        ) : courses.length === 0 ? (
          <div className="mt-10 rounded-xl border border-border p-10 text-center">
            <BookOpen className="mx-auto h-10 w-10 text-muted-foreground" />
            <p className="mt-3 font-medium">Você ainda não comprou nenhum curso.</p>
            <Button asChild className="mt-4"><Link to="/marketplace">Ver cursos</Link></Button>
          </div>
        ) : (
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {courses.map((c) => (
              <Link key={c.id} to="/meus-cursos/$slug" params={{ slug: c.slug }}
                className="group overflow-hidden rounded-xl border border-border bg-card transition hover:border-primary">
                <div className="aspect-video bg-muted">
                  {c.cover_url ? <img src={c.cover_url} alt={c.title} loading="lazy" className="h-full w-full object-cover" />
                    : <div className="flex h-full items-center justify-center"><PlayCircle className="h-10 w-10 text-muted-foreground" /></div>}
                </div>
                <div className="p-4">
                  <h2 className="font-semibold group-hover:text-primary">{c.title}</h2>
                  {c.subtitle && <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{c.subtitle}</p>}
                  <p className="mt-2 text-xs text-muted-foreground">
                    {c.completedLessons} de {c.totalLessons} aulas concluídas
                  </p>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted" aria-label={`Progresso: ${c.progressPercent}%`}>
                    <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${c.progressPercent}%` }} />
                  </div>
                  <p className="mt-1 text-xs font-medium text-primary">
                    {c.progressPercent === 100 ? "Concluído — certificado disponível" : c.progressPercent > 0 ? `${c.progressPercent}% concluído · Continuar` : "Começar"}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
