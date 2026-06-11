import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Star, Users, GraduationCap, Instagram, Youtube, Linkedin, BookOpen,
  Trophy, Loader2, ChevronRight, Sparkles,
} from "lucide-react";
import { getTeacherBySlug, type Course } from "@/lib/marketplace.functions";

export const Route = createFileRoute("/professor/$slug")({
  head: () => ({
    meta: [
      { title: "Professor — Norta Academy" },
      { name: "description", content: "Perfil público do professor: bio, cursos, avaliações e selos." },
    ],
  }),
  component: TeacherPage,
  errorComponent: ({ error }) => (
    <div className="min-h-screen flex items-center justify-center p-6">
      <p className="text-muted-foreground">Erro ao carregar o perfil. {String(error)}</p>
    </div>
  ),
  notFoundComponent: () => (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <div className="flex-1 flex items-center justify-center">
        <Card className="p-10 text-center max-w-md">
          <h2 className="text-2xl font-bold mb-2">Professor não encontrado</h2>
          <Button asChild className="mt-4"><Link to="/marketplace">Voltar ao marketplace</Link></Button>
        </Card>
      </div>
    </div>
  ),
});

const BADGE_META: Record<string, { label: string; cls: string }> = {
  elite: { label: "Elite Norta Academy", cls: "bg-gradient-to-r from-yellow-500 to-orange-500 text-white" },
  destaque: { label: "Professor Destaque", cls: "bg-gradient-to-r from-primary to-accent text-white" },
  top_redacao: { label: "Top Redação", cls: "bg-rose-500 text-white" },
  especialista_tri: { label: "Especialista TRI", cls: "bg-blue-500 text-white" },
  mais_vendido: { label: "Mais Vendido", cls: "bg-orange-500 text-white" },
};

function formatPrice(cents: number, free: boolean) {
  if (free) return "Grátis";
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(cents / 100);
}

function TeacherPage() {
  const { slug } = Route.useParams();
  const fn = useServerFn(getTeacherBySlug);
  const q = useQuery({
    queryKey: ["teacher", slug],
    queryFn: () => fn({ data: { slug } }),
  });

  if (q.isLoading) {
    return (
      <div className="min-h-screen flex flex-col">
        <Navbar />
        <div className="flex-1 flex items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      </div>
    );
  }

  const teacher = q.data?.teacher;
  if (!teacher) throw notFound();
  const courses = q.data?.courses ?? [];

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />

      {/* COVER + IDENTIDADE */}
      <section className="relative">
        <div className="h-48 md:h-64 relative overflow-hidden bg-gradient-to-br from-primary/30 via-accent/20 to-primary/10">
          {teacher.cover_url && <img src={teacher.cover_url} alt="" className="h-full w-full object-cover" />}
          <div className="absolute inset-0 bg-gradient-to-t from-background to-transparent" />
        </div>

        <div className="container -mt-16 md:-mt-20 relative">
          <div className="flex flex-col md:flex-row gap-6 items-start">
            <div className="h-32 w-32 md:h-40 md:w-40 rounded-2xl bg-gradient-to-br from-primary/40 to-accent/40 p-1 shadow-2xl">
              <div className="h-full w-full rounded-2xl bg-background overflow-hidden flex items-center justify-center">
                {teacher.avatar_url ? (
                  <img src={teacher.avatar_url} alt={teacher.display_name} className="h-full w-full object-cover" />
                ) : (
                  <GraduationCap className="h-16 w-16 text-muted-foreground" />
                )}
              </div>
            </div>

            <div className="flex-1 md:pt-16">
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-3xl md:text-4xl font-bold">{teacher.display_name}</h1>
                {teacher.is_featured && (
                  <Badge className="bg-gradient-to-r from-primary to-accent text-white border-0 gap-1">
                    <Sparkles className="h-3 w-3" /> Verificado
                  </Badge>
                )}
              </div>
              {teacher.headline && <p className="text-lg text-muted-foreground mt-1">{teacher.headline}</p>}

              <div className="mt-4 flex flex-wrap gap-2">
                {teacher.badges?.map((b) => {
                  const meta = BADGE_META[b] ?? { label: b, cls: "bg-muted" };
                  return <Badge key={b} className={`${meta.cls} border-0`}>{meta.label}</Badge>;
                })}
              </div>

              <div className="mt-4 flex flex-wrap gap-6 text-sm">
                <div className="flex items-center gap-1.5">
                  <Star className="h-4 w-4 fill-yellow-500 text-yellow-500" />
                  <span className="font-semibold">{Number(teacher.avg_rating).toFixed(1)}</span>
                  <span className="text-muted-foreground">({teacher.rating_count})</span>
                </div>
                <div className="flex items-center gap-1.5 text-muted-foreground">
                  <Users className="h-4 w-4" /> {teacher.total_students} alunos
                </div>
                <div className="flex items-center gap-1.5 text-muted-foreground">
                  <BookOpen className="h-4 w-4" /> {teacher.total_courses} cursos
                </div>
                <div className="flex items-center gap-1.5 text-muted-foreground">
                  <Trophy className="h-4 w-4" /> Score {Math.round(Number(teacher.ranking_score))}
                </div>
              </div>

              <div className="mt-4 flex gap-3">
                {teacher.social_instagram && (
                  <a href={teacher.social_instagram} target="_blank" rel="noopener noreferrer" className="text-muted-foreground hover:text-primary transition">
                    <Instagram className="h-5 w-5" />
                  </a>
                )}
                {teacher.social_youtube && (
                  <a href={teacher.social_youtube} target="_blank" rel="noopener noreferrer" className="text-muted-foreground hover:text-primary transition">
                    <Youtube className="h-5 w-5" />
                  </a>
                )}
                {teacher.social_linkedin && (
                  <a href={teacher.social_linkedin} target="_blank" rel="noopener noreferrer" className="text-muted-foreground hover:text-primary transition">
                    <Linkedin className="h-5 w-5" />
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      <main className="container py-10 flex-1 grid md:grid-cols-[280px_1fr] gap-8">
        {/* SIDEBAR */}
        <aside className="space-y-6">
          {teacher.bio && (
            <Card className="p-5">
              <h3 className="font-semibold mb-2">Sobre</h3>
              <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap">{teacher.bio}</p>
            </Card>
          )}
          {teacher.specialties?.length > 0 && (
            <Card className="p-5">
              <h3 className="font-semibold mb-3">Especialidades</h3>
              <div className="flex flex-wrap gap-2">
                {teacher.specialties.map((s) => (
                  <Badge key={s} variant="secondary">{s}</Badge>
                ))}
              </div>
            </Card>
          )}
        </aside>

        {/* CURSOS */}
        <section>
          <h2 className="text-2xl font-bold mb-4 flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-primary" /> Cursos publicados
            <Badge variant="secondary" className="ml-2">{courses.length}</Badge>
          </h2>

          {courses.length === 0 ? (
            <Card className="p-10 text-center">
              <p className="text-muted-foreground">Este professor ainda não publicou cursos.</p>
            </Card>
          ) : (
            <div className="grid sm:grid-cols-2 gap-4">
              {courses.map((c: Course) => (
                <Link key={c.id} to="/curso/$slug" params={{ slug: c.slug }}>
                  <Card className="overflow-hidden hover:border-primary/60 hover:shadow-xl transition-all group h-full">
                    <div className="aspect-video bg-gradient-to-br from-primary/20 to-accent/10 relative overflow-hidden">
                      {c.cover_url ? (
                        <img src={c.cover_url} alt={c.title} className="h-full w-full object-cover group-hover:scale-105 transition-transform" />
                      ) : (
                        <div className="h-full w-full flex items-center justify-center"><BookOpen className="h-10 w-10 text-primary/40" /></div>
                      )}
                    </div>
                    <div className="p-4">
                      <div className="text-xs text-muted-foreground uppercase">{c.subject}</div>
                      <h3 className="font-semibold line-clamp-2 mt-1 group-hover:text-primary">{c.title}</h3>
                      <div className="flex items-center justify-between mt-3">
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <Star className="h-3 w-3 fill-yellow-500 text-yellow-500" />
                          {Number(c.avg_rating).toFixed(1)}
                        </div>
                        <div className="text-base font-bold text-primary">{formatPrice(c.price_cents, c.is_free)}</div>
                      </div>
                    </div>
                  </Card>
                </Link>
              ))}
            </div>
          )}
        </section>
      </main>

      <Footer />
    </div>
  );
}
