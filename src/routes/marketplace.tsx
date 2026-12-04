import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useState, useMemo } from "react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Search, Star, Users, Clock, Sparkles, Flame, TrendingUp, GraduationCap,
  ShoppingBag, Trophy, Loader2, BookOpen, ChevronRight,
} from "lucide-react";
import { listCourses, listTopTeachers, type Course } from "@/lib/marketplace.functions";

export const Route = createFileRoute("/marketplace")({
  head: () => ({
    meta: [
{ title: "Marketplace de Professores - PROVAZ" },
      { name: "description", content: "Explore cursos de professores especialistas em ENEM no marketplace PROVAZ: videoaulas, materiais e turmas com acompanhamento." },
      { property: "og:title", content: "Marketplace de professores do ENEM — PROVAZ" },
      { property: "og:description", content: "Cursos e turmas de professores especialistas em ENEM, dentro da plataforma PROVAZ." },
      { property: "og:url", content: "https://provazpro.com/marketplace" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://provazpro.com/marketplace" }],
  }),
  component: MarketplacePage,
});

const SUBJECTS = [
  { v: "matematica", l: "Matemática" },
  { v: "portugues", l: "Português" },
  { v: "redacao", l: "Redação" },
  { v: "fisica", l: "Física" },
  { v: "quimica", l: "Química" },
  { v: "biologia", l: "Biologia" },
  { v: "historia", l: "História" },
  { v: "geografia", l: "Geografia" },
  { v: "filosofia", l: "Filosofia" },
  { v: "sociologia", l: "Sociologia" },
  { v: "ingles", l: "Inglês" },
];

function formatPrice(cents: number, free: boolean) {
  if (free) return "Grátis";
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(cents / 100);
}

function MarketplacePage() {
  const [search, setSearch] = useState("");
  const [subject, setSubject] = useState<string>("all");
  const [level, setLevel] = useState<string>("all");
  const [sort, setSort] = useState<string>("popular");
  const [onlyFree, setOnlyFree] = useState(false);

  const listFn = useServerFn(listCourses);
  const topTeachersFn = useServerFn(listTopTeachers);

  const filters = useMemo(
    () => ({
      search: search.trim() || undefined,
      subject: subject === "all" ? undefined : subject,
      level: level === "all" ? undefined : (level as any),
      sort: sort as any,
      onlyFree: onlyFree || undefined,
    }),
    [search, subject, level, sort, onlyFree],
  );

  const coursesQ = useQuery({
    queryKey: ["marketplace-courses", filters],
    queryFn: () => listFn({ data: filters }),
  });

  const teachersQ = useQuery({
    queryKey: ["marketplace-top-teachers"],
    queryFn: () => topTeachersFn(),
  });

  const courses = coursesQ.data?.courses ?? [];
  const featured = courses.filter((c) => c.is_featured).slice(0, 3);
  const teachers = teachersQ.data?.teachers ?? [];

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Navbar />

      {/* HERO */}
      <section className="relative overflow-hidden border-b">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/15 via-background to-accent/10" />
        <div className="absolute -top-32 -right-32 h-96 w-96 rounded-full bg-primary/20 blur-3xl" />
        <div className="absolute -bottom-32 -left-32 h-96 w-96 rounded-full bg-accent/20 blur-3xl" />
        <div className="container relative py-12 md:py-20">
          <Badge variant="secondary" className="mb-4 gap-1.5">
            <Sparkles className="h-3.5 w-3.5" /> Marketplace creator economy
          </Badge>
          <h1 className="text-4xl md:text-6xl font-bold tracking-tight bg-gradient-to-br from-foreground to-foreground/60 bg-clip-text text-transparent max-w-3xl">
            Aprenda com os professores que mais aprovam no ENEM
          </h1>
          <p className="mt-4 text-lg text-muted-foreground max-w-2xl">
            Cursos, mentorias e simulados criados por especialistas. Comissão zero pra você - pague apenas o que vale a pena.
          </p>

          <div className="mt-8 flex flex-col md:flex-row gap-3 max-w-3xl">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Busque por matéria, professor ou curso…"
                className="pl-10 h-12 text-base"
              />
            </div>
            <Button size="lg" className="gap-2">
              <Search className="h-4 w-4" /> Buscar
            </Button>
          </div>

          <div className="mt-6 flex flex-wrap gap-4 text-sm text-muted-foreground">
            <div className="flex items-center gap-1.5"><GraduationCap className="h-4 w-4 text-primary" /> +500 professores aprovados</div>
            <div className="flex items-center gap-1.5"><BookOpen className="h-4 w-4 text-primary" /> Cursos focados em ENEM</div>
            <div className="flex items-center gap-1.5"><Trophy className="h-4 w-4 text-primary" /> Avaliados por alunos reais</div>
          </div>
        </div>
      </section>

      <main className="container py-10 flex-1">
        {/* FILTROS */}
        <div className="flex flex-wrap gap-3 mb-8 items-center">
          <Select value={subject} onValueChange={setSubject}>
            <SelectTrigger className="w-44"><SelectValue placeholder="Matéria" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas as matérias</SelectItem>
              {SUBJECTS.map((s) => (
                <SelectItem key={s.v} value={s.v}>{s.l}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={level} onValueChange={setLevel}>
            <SelectTrigger className="w-40"><SelectValue placeholder="Nível" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os níveis</SelectItem>
              <SelectItem value="iniciante">Iniciante</SelectItem>
              <SelectItem value="intermediario">Intermediário</SelectItem>
              <SelectItem value="avancado">Avançado</SelectItem>
            </SelectContent>
          </Select>
          <Select value={sort} onValueChange={setSort}>
            <SelectTrigger className="w-44"><SelectValue placeholder="Ordenar" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="popular">Mais populares</SelectItem>
              <SelectItem value="rating">Melhor avaliados</SelectItem>
              <SelectItem value="new">Mais recentes</SelectItem>
              <SelectItem value="price_asc">Menor preço</SelectItem>
              <SelectItem value="price_desc">Maior preço</SelectItem>
            </SelectContent>
          </Select>
          <Button
            variant={onlyFree ? "default" : "outline"}
            size="sm"
            onClick={() => setOnlyFree((v) => !v)}
            className="gap-1.5"
          >
            <Sparkles className="h-3.5 w-3.5" /> Grátis
          </Button>
        </div>

        {/* DESTAQUES */}
        {featured.length > 0 && (
          <section className="mb-12">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-2xl font-bold flex items-center gap-2">
                <Flame className="h-5 w-5 text-orange-500" /> Cursos em destaque
              </h2>
            </div>
            <div className="grid md:grid-cols-3 gap-4">
              {featured.map((c) => <FeaturedCard key={c.id} course={c} />)}
            </div>
          </section>
        )}

        {/* TOP PROFESSORES */}
        {teachers.length > 0 && (
          <section className="mb-12">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-2xl font-bold flex items-center gap-2">
                <Trophy className="h-5 w-5 text-yellow-500" /> Top Professores
              </h2>
            </div>
            <div className="flex gap-4 overflow-x-auto pb-2 -mx-1 px-1 snap-x">
              {teachers.map((t) => (
                <Link
                  key={t.user_id}
                  to="/professor/$slug"
                  params={{ slug: t.slug }}
                  className="snap-start min-w-[220px]"
                >
                  <Card className="p-4 hover:border-primary/60 hover:shadow-lg transition-all group">
                    <div className="flex flex-col items-center text-center">
                      <div className="relative">
                        <div className="h-20 w-20 rounded-full bg-gradient-to-br from-primary/30 to-accent/30 p-0.5">
                          <div className="h-full w-full rounded-full bg-background flex items-center justify-center overflow-hidden">
                            {t.avatar_url ? (
                              <img src={t.avatar_url} alt={t.display_name} className="h-full w-full object-cover" />
                            ) : (
                              <GraduationCap className="h-8 w-8 text-muted-foreground" />
                            )}
                          </div>
                        </div>
                        {t.badges?.includes("elite") && (
                          <Badge className="absolute -bottom-1 -right-1 bg-gradient-to-r from-yellow-500 to-orange-500 text-white border-0 text-[10px]">
                            ELITE
                          </Badge>
                        )}
                      </div>
                      <div className="mt-3 font-semibold truncate w-full">{t.display_name}</div>
                      {t.headline && <div className="text-xs text-muted-foreground line-clamp-2 mt-1">{t.headline}</div>}
                      <div className="mt-3 flex items-center gap-3 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1"><Star className="h-3 w-3 fill-yellow-500 text-yellow-500" />{Number(t.avg_rating).toFixed(1)}</span>
                        <span className="flex items-center gap-1"><Users className="h-3 w-3" />{t.total_students}</span>
                      </div>
                    </div>
                  </Card>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* GRID DE CURSOS */}
        <section>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-2xl font-bold flex items-center gap-2">
              <ShoppingBag className="h-5 w-5 text-primary" /> Todos os cursos
              <Badge variant="secondary" className="ml-2">{courses.length}</Badge>
            </h2>
          </div>

          {coursesQ.isLoading ? (
            <div className="grid md:grid-cols-3 lg:grid-cols-4 gap-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <Card key={i} className="overflow-hidden">
                  <div className="aspect-video bg-muted animate-pulse" />
                  <div className="p-4 space-y-2">
                    <div className="h-4 bg-muted animate-pulse rounded w-3/4" />
                    <div className="h-3 bg-muted animate-pulse rounded w-1/2" />
                  </div>
                </Card>
              ))}
            </div>
          ) : courses.length === 0 ? (
            <Card className="p-16 text-center">
              <div className="mx-auto h-16 w-16 rounded-full bg-muted flex items-center justify-center mb-4">
                <BookOpen className="h-8 w-8 text-muted-foreground" />
              </div>
              <h3 className="text-lg font-semibold mb-2">Nenhum curso encontrado</h3>
              <p className="text-sm text-muted-foreground max-w-md mx-auto">
                Em breve, professores aprovados publicarão cursos aqui. Quer ser um deles?
              </p>
              <Button asChild className="mt-6 gap-2">
                <Link to="/aplicar-professor">
                  <GraduationCap className="h-4 w-4" /> Quero ensinar
                </Link>
              </Button>
            </Card>
          ) : (
            <div className="grid sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {courses.map((c) => <CourseCard key={c.id} course={c} />)}
            </div>
          )}
        </section>
      </main>

      <Footer />
    </div>
  );
}

function CourseCard({ course }: { course: Course }) {
  return (
    <Link to="/curso/$slug" params={{ slug: course.slug }}>
      <Card className="overflow-hidden hover:border-primary/60 hover:shadow-xl hover:-translate-y-1 transition-all duration-300 group h-full flex flex-col">
        <div className="aspect-video relative overflow-hidden bg-gradient-to-br from-primary/20 via-accent/10 to-primary/5">
          {course.cover_url ? (
            <img src={course.cover_url} alt={course.title} loading="lazy" className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-500" />
          ) : (
            <div className="h-full w-full flex items-center justify-center">
              <BookOpen className="h-12 w-12 text-primary/40" />
            </div>
          )}
          <div className="absolute top-2 left-2 flex flex-wrap gap-1">
            {course.is_bestseller && (
              <Badge className="bg-orange-500/95 text-white border-0 gap-1"><Flame className="h-3 w-3" />Mais vendido</Badge>
            )}
            {course.is_free && (
              <Badge className="bg-green-500/95 text-white border-0">Grátis</Badge>
            )}
          </div>
        </div>
        <div className="p-4 flex flex-col flex-1">
          <div className="text-xs text-muted-foreground uppercase tracking-wide mb-1">{course.subject}</div>
          <h3 className="font-semibold line-clamp-2 group-hover:text-primary transition-colors">{course.title}</h3>
          {course.teacher && (
            <div className="text-xs text-muted-foreground mt-1 truncate">por {course.teacher.display_name}</div>
          )}
          <div className="flex items-center gap-3 mt-3 text-xs text-muted-foreground">
            <span className="flex items-center gap-1">
              <Star className="h-3 w-3 fill-yellow-500 text-yellow-500" />
              {Number(course.avg_rating).toFixed(1)} ({course.rating_count})
            </span>
            <span className="flex items-center gap-1"><Users className="h-3 w-3" />{course.total_students}</span>
          </div>
          <div className="mt-auto pt-3 flex items-baseline justify-between">
            <div>
              {course.original_price_cents && course.original_price_cents > course.price_cents && (
                <div className="text-xs text-muted-foreground line-through">{formatPrice(course.original_price_cents, false)}</div>
              )}
              <div className="text-lg font-bold text-primary">{formatPrice(course.price_cents, course.is_free)}</div>
            </div>
            <ChevronRight className="h-5 w-5 text-muted-foreground group-hover:translate-x-1 group-hover:text-primary transition-all" />
          </div>
        </div>
      </Card>
    </Link>
  );
}

function FeaturedCard({ course }: { course: Course }) {
  return (
    <Link to="/curso/$slug" params={{ slug: course.slug }}>
      <Card className="overflow-hidden relative group h-full border-primary/30 hover:border-primary hover:shadow-2xl transition-all">
        <div className="aspect-[16/10] relative overflow-hidden bg-gradient-to-br from-primary/30 to-accent/20">
          {course.cover_url ? (
            <img src={course.cover_url} alt={course.title} loading="lazy" className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-700" />
          ) : (
            <div className="h-full w-full flex items-center justify-center">
              <Sparkles className="h-16 w-16 text-primary/40" />
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-background via-background/40 to-transparent" />
          <Badge className="absolute top-3 right-3 bg-gradient-to-r from-primary to-accent text-white border-0 gap-1">
            <TrendingUp className="h-3 w-3" /> Destaque
          </Badge>
        </div>
        <div className="p-5 -mt-12 relative">
          <h3 className="text-xl font-bold line-clamp-2 group-hover:text-primary transition-colors">{course.title}</h3>
          {course.subtitle && <p className="text-sm text-muted-foreground line-clamp-2 mt-1">{course.subtitle}</p>}
          <div className="flex items-center justify-between mt-4">
            <div className="flex items-center gap-3 text-xs">
              <span className="flex items-center gap-1"><Star className="h-3.5 w-3.5 fill-yellow-500 text-yellow-500" />{Number(course.avg_rating).toFixed(1)}</span>
              <span className="flex items-center gap-1 text-muted-foreground"><Clock className="h-3.5 w-3.5" />{Math.round(course.duration_minutes / 60)}h</span>
            </div>
            <div className="text-lg font-bold text-primary">{formatPrice(course.price_cents, course.is_free)}</div>
          </div>
        </div>
      </Card>
    </Link>
  );
}
