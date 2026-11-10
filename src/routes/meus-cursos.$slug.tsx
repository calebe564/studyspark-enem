import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { ArrowLeft, Loader2, Lock, PlayCircle } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { RequireAuth } from "@/components/RequireAuth";
import { Button } from "@/components/ui/button";
import { getCoursePlayer } from "@/lib/my-courses.functions";

export const Route = createFileRoute("/meus-cursos/$slug")({
  head: () => ({
    meta: [
      { title: "Assistir curso - PROVAZ" },
      { name: "description", content: "Assista às aulas do seu curso comprado na Provaz." },
      { property: "og:title", content: "Assistir curso - PROVAZ" },
      { property: "og:description", content: "Player de aulas do curso comprado." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => (
    <RequireAuth>
      <Player />
    </RequireAuth>
  ),
});

function embedUrl(url: string): string | null {
  const yt = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([\w-]{6,})/);
  if (yt) return `https://www.youtube.com/embed/${yt[1]}`;
  const vm = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (vm) return `https://player.vimeo.com/video/${vm[1]}`;
  return null;
}

function Player() {
  const { slug } = Route.useParams();
  const fn = useServerFn(getCoursePlayer);
  const q = useQuery({ queryKey: ["course-player", slug], queryFn: () => fn({ data: { slug } }) });
  const [currentId, setCurrentId] = useState<string | null>(null);

  if (q.isLoading) return <Shell><div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin" /></div></Shell>;
  const d = q.data;
  if (!d || "error" in d) {
    return (
      <Shell>
        <div className="mx-auto max-w-md rounded-xl border border-border p-10 text-center">
          <Lock className="mx-auto h-10 w-10 text-muted-foreground" />
          <p className="mt-3 font-medium">{d && "error" in d ? d.error : "Não foi possível carregar o curso."}</p>
          <Button asChild className="mt-4"><Link to="/curso/$slug" params={{ slug }}>Ver página do curso</Link></Button>
        </div>
      </Shell>
    );
  }
  const lessons = d.lessons;
  const current = lessons.find((l) => l.id === currentId) ?? lessons[0];
  const src = current?.video_url ? embedUrl(current.video_url) : null;

  return (
    <Shell>
      <Link to="/meus-cursos" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Meus cursos
      </Link>
      <h1 className="mt-2 text-2xl font-bold">{d.course.title}</h1>
      {lessons.length === 0 ? (
        <p className="mt-6 text-muted-foreground">Este curso ainda não tem aulas publicadas.</p>
      ) : (
        <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_320px]">
          <div>
            <div className="aspect-video overflow-hidden rounded-xl bg-muted">
              {src ? <iframe src={src} title={current.title} className="h-full w-full" allow="autoplay; fullscreen; picture-in-picture" allowFullScreen />
                : current?.video_url ? <video src={current.video_url} controls className="h-full w-full" />
                : <div className="flex h-full items-center justify-center text-muted-foreground">Aula sem vídeo</div>}
            </div>
            <h2 className="mt-4 text-xl font-semibold">{current.title}</h2>
            {current.description && <p className="mt-2 whitespace-pre-wrap text-muted-foreground">{current.description}</p>}
          </div>
          <ol className="space-y-1 rounded-xl border border-border p-2">
            {lessons.map((l, i) => (
              <li key={l.id}>
                <button onClick={() => setCurrentId(l.id)}
                  className={`flex w-full items-start gap-2 rounded-lg p-2 text-left text-sm hover:bg-muted ${l.id === current.id ? "bg-muted font-medium" : ""}`}>
                  <PlayCircle className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <span>{i + 1}. {l.title}</span>
                </button>
              </li>
            ))}
          </ol>
        </div>
      )}
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="container mx-auto max-w-6xl px-4 py-8">{children}</main>
    </div>
  );
}
