import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Star, Users, Clock, BookOpen, CheckCircle2, Lock, ShoppingCart,
  GraduationCap, Award, Loader2, Sparkles, PlayCircle,
} from "lucide-react";
import { getCourseBySlug } from "@/lib/marketplace.functions";
import { CourseBuyButton } from "@/components/marketplace/CourseBuyButton";

export const Route = createFileRoute("/curso/$slug")({
  validateSearch: (search: Record<string, unknown>): { compra?: string } => ({
    compra: typeof search.compra === "string" ? search.compra : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Curso de professor especialista — PROVAZ Marketplace" },
      { name: "description", content: "Compre cursos premium de professores especialistas em ENEM no marketplace PROVAZ: videoaulas, materiais e acompanhamento." },
      { property: "og:title", content: "Curso de professor especialista — PROVAZ Marketplace" },
      { property: "og:description", content: "Videoaulas, materiais e acompanhamento de professores especialistas em ENEM, dentro da plataforma PROVAZ." },
      { property: "og:type", content: "product" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CoursePage,
  errorComponent: ({ error }) => (
    <div className="min-h-screen flex items-center justify-center p-6">
      <p className="text-muted-foreground">Não foi possível carregar este curso. {String(error)}</p>
    </div>
  ),
  notFoundComponent: () => (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <div className="flex-1 flex items-center justify-center">
        <Card className="p-10 text-center max-w-md">
          <h2 className="text-2xl font-bold mb-2">Curso não encontrado</h2>
          <p className="text-muted-foreground mb-6">Talvez tenha sido removido ou esteja indisponível.</p>
          <Button asChild><Link to="/marketplace">Voltar ao marketplace</Link></Button>
        </Card>
      </div>
    </div>
  ),
});

function formatPrice(cents: number, free: boolean) {
  if (free) return "Grátis";
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(cents / 100);
}

function CoursePage() {
  const { slug } = Route.useParams();
  const search = Route.useSearch();
  const queryClient = useQueryClient();
  const fn = useServerFn(getCourseBySlug);
  const q = useQuery({
    queryKey: ["course", slug],
    queryFn: () => fn({ data: { slug } }),
  });

  // Retorno do checkout Stripe: confirma a compra, atualiza o acesso e
  // remove o parâmetro da URL (antes ninguém lia `?compra=ok`, então o
  // aluno voltava para a mesma página sem saber se a compra deu certo).
  useEffect(() => {
    if (search.compra !== "ok") return;
    toast.success("Compra confirmada! Bem-vindo(a) ao curso.");
    void queryClient.invalidateQueries({ queryKey: ["course-access"] });
    const url = new URL(window.location.href);
    url.searchParams.delete("compra");
    window.history.replaceState({}, "", url);
  }, [search.compra, queryClient]);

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

  const course = q.data?.course;
  if (!course) throw notFound();

  const discount = course.original_price_cents && course.original_price_cents > course.price_cents
    ? Math.round(100 - (course.price_cents / course.original_price_cents) * 100)
    : 0;

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />

      {/* HERO */}
      <section className="relative border-b">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/15 via-background to-accent/10" />
        <div className="container relative py-10 md:py-16">
          <div className="grid lg:grid-cols-[1fr_400px] gap-10">
            <div>
              <Link to="/marketplace" className="text-sm text-muted-foreground hover:text-primary mb-3 inline-block">
                ← Marketplace
              </Link>
              <div className="flex flex-wrap gap-2 mb-3">
                <Badge variant="secondary">{course.subject}</Badge>
                <Badge variant="outline">{course.level}</Badge>
                {course.is_bestseller && <Badge className="bg-orange-500 text-white border-0">Mais vendido</Badge>}
                {course.is_featured && <Badge className="bg-gradient-to-r from-primary to-accent text-white border-0">Destaque</Badge>}
              </div>
              <h1 className="text-3xl md:text-5xl font-bold tracking-tight">{course.title}</h1>
              {course.subtitle && <p className="mt-4 text-lg text-muted-foreground">{course.subtitle}</p>}

              <div className="mt-6 flex flex-wrap items-center gap-5 text-sm">
                <div className="flex items-center gap-1.5">
                  <Star className="h-4 w-4 fill-yellow-500 text-yellow-500" />
                  <span className="font-semibold">{Number(course.avg_rating).toFixed(1)}</span>
                  <span className="text-muted-foreground">({course.rating_count} avaliações)</span>
                </div>
                <div className="flex items-center gap-1.5 text-muted-foreground">
                  <Users className="h-4 w-4" /> {course.total_students} alunos
                </div>
                {course.duration_minutes > 0 && (
                  <div className="flex items-center gap-1.5 text-muted-foreground">
                    <Clock className="h-4 w-4" /> {Math.round(course.duration_minutes / 60)}h de conteúdo
                  </div>
                )}
                <div className="flex items-center gap-1.5 text-muted-foreground">
                  <BookOpen className="h-4 w-4" /> {course.total_lessons} aulas
                </div>
              </div>

              {course.teacher && (
                <Link
                  to="/professor/$slug"
                  params={{ slug: course.teacher.slug }}
                  className="mt-6 inline-flex items-center gap-3 group"
                >
                  <div className="h-12 w-12 rounded-full bg-gradient-to-br from-primary/40 to-accent/40 p-0.5">
                    <div className="h-full w-full rounded-full bg-background overflow-hidden flex items-center justify-center">
                      {course.teacher.avatar_url ? (
                        <img src={course.teacher.avatar_url} alt={course.teacher.display_name} className="h-full w-full object-cover" />
                      ) : (
                        <GraduationCap className="h-5 w-5 text-muted-foreground" />
                      )}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-muted-foreground">Criado por</div>
                    <div className="font-semibold group-hover:text-primary transition-colors">{course.teacher.display_name}</div>
                  </div>
                </Link>
              )}
            </div>

            {/* PURCHASE CARD (sticky on desktop) */}
            <Card className="overflow-hidden self-start lg:sticky lg:top-20 border-primary/30 shadow-2xl">
              <div className="aspect-video relative bg-gradient-to-br from-primary/30 to-accent/20">
                {course.cover_url ? (
                  <img src={course.cover_url} alt={course.title} loading="lazy" className="h-full w-full object-cover" />
                ) : (
                  <div className="h-full w-full flex items-center justify-center">
                    <PlayCircle className="h-16 w-16 text-primary/50" />
                  </div>
                )}
              </div>
              <div className="p-6">
                <div className="flex items-baseline gap-3">
                  <span className="text-3xl font-bold text-primary">{formatPrice(course.price_cents, course.is_free)}</span>
                  {discount > 0 && (
                    <>
                      <span className="text-base text-muted-foreground line-through">{formatPrice(course.original_price_cents!, false)}</span>
                      <Badge className="bg-green-500 text-white border-0">-{discount}%</Badge>
                    </>
                  )}
                </div>

                <CourseBuyButton courseId={course.id} slug={course.slug} isFree={course.is_free} />

                <ul className="mt-6 space-y-2 text-sm">
                  <li className="flex items-center gap-2 text-muted-foreground"><CheckCircle2 className="h-4 w-4 text-green-500" /> Acesso vitalício</li>
                  <li className="flex items-center gap-2 text-muted-foreground"><CheckCircle2 className="h-4 w-4 text-green-500" /> Certificado digital</li>
                  <li className="flex items-center gap-2 text-muted-foreground"><CheckCircle2 className="h-4 w-4 text-green-500" /> Comunidade exclusiva</li>
                  <li className="flex items-center gap-2 text-muted-foreground"><CheckCircle2 className="h-4 w-4 text-green-500" /> 7 dias de garantia</li>
                </ul>
              </div>
            </Card>
          </div>
        </div>
      </section>

      <main className="container py-10 flex-1 max-w-4xl">
        {course.what_you_learn?.length > 0 && (
          <Card className="p-6 mb-8">
            <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary" /> O que você vai aprender
            </h2>
            <ul className="grid sm:grid-cols-2 gap-3">
              {course.what_you_learn.map((item, i) => (
                <li key={i} className="flex items-start gap-2 text-sm">
                  <CheckCircle2 className="h-4 w-4 text-green-500 mt-0.5 flex-shrink-0" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </Card>
        )}

        {course.description && (
          <Card className="p-6 mb-8">
            <h2 className="text-xl font-bold mb-4">Sobre o curso</h2>
            <p className="text-muted-foreground whitespace-pre-wrap leading-relaxed">{course.description}</p>
          </Card>
        )}

        {course.requirements?.length > 0 && (
          <Card className="p-6 mb-8">
            <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
              <Award className="h-5 w-5 text-primary" /> Requisitos
            </h2>
            <ul className="space-y-2 text-sm text-muted-foreground">
              {course.requirements.map((r, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="text-primary mt-1">•</span>
                  <span>{r}</span>
                </li>
              ))}
            </ul>
          </Card>
        )}

        {course.tags?.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-8">
            {course.tags.map((t) => (
              <Badge key={t} variant="outline">{t}</Badge>
            ))}
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
