import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft, Award, CheckCircle2, Download, FileText, Link2, Loader2, Lock,
  PlayCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Navbar } from "@/components/Navbar";
import { RequireAuth } from "@/components/RequireAuth";
import { Button } from "@/components/ui/button";
import { getCoursePlayer, getCourseMaterialUrl } from "@/lib/my-courses.functions";
import {
  getCourseProgress,
  listMyCertificates,
  toggleLessonComplete,
} from "@/lib/course-progress.functions";
import { exportCertificatePdf } from "@/lib/certificate-pdf";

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

function fmtSize(bytes: number | null): string {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function kindLabel(kind: string): string {
  return (
    { pdf: "PDF", exercise: "Exercício", extra: "Material extra", slide: "Slides", link: "Link" } as Record<string, string>
  )[kind] ?? kind;
}

function Player() {
  const { slug } = Route.useParams();
  const queryClient = useQueryClient();
  const playerFn = useServerFn(getCoursePlayer);
  const progressFn = useServerFn(getCourseProgress);
  const toggleFn = useServerFn(toggleLessonComplete);
  const certsFn = useServerFn(listMyCertificates);
  const materialUrlFn = useServerFn(getCourseMaterialUrl);
  const q = useQuery({ queryKey: ["course-player", slug], queryFn: () => playerFn({ data: { slug } }) });
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [downloadingCert, setDownloadingCert] = useState(false);
  const [downloadingMaterialId, setDownloadingMaterialId] = useState<string | null>(null);

  const courseId = q.data && !("error" in q.data) ? q.data.course.id : null;
  const pq = useQuery({
    queryKey: ["course-progress", courseId],
    queryFn: () => progressFn({ data: { courseId: courseId! } }),
    enabled: !!courseId,
  });
  const progress = pq.data && !("error" in pq.data) ? pq.data : null;

  // Retomada: abre na primeira aula não concluída (ou na primeira aula).
  // Espera o progresso carregar antes de escolher: antes, o efeito rodava
  // assim que o player chegava (progresso ainda carregando) e fixava a aula 1,
  // então a retomada falhava na maioria das vezes (condição de corrida). O
  // ref impede que um clique manual do aluno seja sobrescrito depois.
  const resumedRef = useRef(false);
  useEffect(() => {
    if (!q.data || "error" in q.data) return;
    if (resumedRef.current || currentId) return;
    if (pq.isLoading) return;
    resumedRef.current = true;
    setCurrentId(progress?.nextLessonId ?? q.data.lessons[0]?.id ?? null);
  }, [q.data, progress, pq.isLoading, currentId]);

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
  const materials = d.materials ?? [];
  const current = lessons.find((l) => l.id === currentId) ?? lessons[0];
  const src = current?.video_url ? embedUrl(current.video_url) : null;
  const completedIds = new Set(progress?.completedLessonIds ?? []);
  const isCurrentDone = current ? completedIds.has(current.id) : false;
  const currentMaterials = current ? materials.filter((m) => m.lesson_id === current.id) : [];
  const courseMaterials = materials.filter((m) => !m.lesson_id);

  const handleToggle = async () => {
    if (!current) return;
    setSaving(true);
    try {
      const r = await toggleFn({ data: { lessonId: current.id, completed: !isCurrentDone } });
      if (r && "error" in r) {
        toast.error(r.error);
        return;
      }
      await queryClient.invalidateQueries({ queryKey: ["course-progress", courseId] });
      await queryClient.invalidateQueries({ queryKey: ["my-courses"] });
      if (!isCurrentDone && r && !("error" in r) && r.percent === 100) {
        toast.success("Curso concluído! Seu certificado está disponível.");
      } else {
        toast.success(isCurrentDone ? "Aula marcada como não concluída." : "Aula concluída!");
      }
    } catch {
      toast.error("Não foi possível salvar o progresso.");
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadMaterial = async (materialId: string) => {
    setDownloadingMaterialId(materialId);
    try {
      const r = await materialUrlFn({ data: { materialId } });
      if ("error" in r) {
        toast.error(r.error);
        return;
      }
      window.open(r.url, "_blank", "noopener,noreferrer");
    } catch {
      toast.error("Não foi possível gerar o link de download.");
    } finally {
      setDownloadingMaterialId(null);
    }
  };

  const handleDownloadCert = async () => {
    if (!progress?.certificate) return;
    setDownloadingCert(true);
    try {
      const { certificates } = await certsFn();
      const cert = certificates.find((c) => c.courseSlug === slug);
      if (!cert) {
        toast.error("Certificado ainda não foi emitido. Conclua todas as aulas.");
        return;
      }
      await exportCertificatePdf({
        id: cert.code,
        title: d.course.title,
        subtitle: "Conclusão de curso",
        studentName: cert.studentName,
        date: new Date(cert.issuedAt).toLocaleDateString("pt-BR"),
        tier: "ouro",
        typeLabel: "Curso",
        verifyUrl: `https://studyspark-enem.lovable.app/certificados/verificar?codigo=${encodeURIComponent(cert.code)}`,
      });
    } catch {
      toast.error("Não foi possível gerar o certificado em PDF.");
    } finally {
      setDownloadingCert(false);
    }
  };

  return (
    <Shell>
      <Link to="/meus-cursos" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Meus cursos
      </Link>
      <h1 className="mt-2 text-2xl font-bold">{d.course.title}</h1>

      {progress && (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <div className="h-2 flex-1 min-w-40 overflow-hidden rounded-full bg-muted" aria-label={`Progresso: ${progress.percent}%`}>
            <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${progress.percent}%` }} />
          </div>
          <span className="text-sm font-medium">{progress.percent}% concluído</span>
          <span className="text-sm text-muted-foreground">
            {progress.completedCount} de {progress.totalLessons} aulas
          </span>
        </div>
      )}

      {progress?.certificate && (
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4">
          <Award className="h-6 w-6 text-emerald-500" />
          <div className="flex-1 min-w-40">
            <p className="font-semibold">Curso concluído — certificado disponível!</p>
            <p className="text-sm text-muted-foreground">Código {progress.certificate.code}</p>
          </div>
          <Button onClick={handleDownloadCert} disabled={downloadingCert} className="gap-2">
            {downloadingCert ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            Baixar certificado (PDF)
          </Button>
        </div>
      )}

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
            <div className="mt-4">
              <Button onClick={handleToggle} disabled={saving} variant={isCurrentDone ? "outline" : "default"} className="gap-2">
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                {isCurrentDone ? "Concluída — desmarcar" : "Marcar aula como concluída"}
              </Button>
            </div>

            {currentMaterials.length > 0 && (
              <MaterialsBlock title="Materiais desta aula" items={currentMaterials} onDownload={handleDownloadMaterial} downloadingId={downloadingMaterialId} />
            )}
            {courseMaterials.length > 0 && (
              <MaterialsBlock title="Materiais do curso" items={courseMaterials} onDownload={handleDownloadMaterial} downloadingId={downloadingMaterialId} />
            )}
          </div>
          <ol className="space-y-1 rounded-xl border border-border p-2">
            {lessons.map((l, i) => {
              const done = completedIds.has(l.id);
              return (
                <li key={l.id}>
                  <button onClick={() => setCurrentId(l.id)}
                    className={`flex w-full items-start gap-2 rounded-lg p-2 text-left text-sm hover:bg-muted ${l.id === current.id ? "bg-muted font-medium" : ""}`}>
                    {done
                      ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                      : <PlayCircle className="mt-0.5 h-4 w-4 shrink-0 text-primary" />}
                    <span className={done ? "text-muted-foreground" : undefined}>{i + 1}. {l.title}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
      )}
    </Shell>
  );
}

function MaterialsBlock({ title, items, onDownload, downloadingId }: {
  title: string;
  items: { id: string; title: string; description: string | null; kind: string; file_url: string | null; external_url: string | null; file_size_bytes: number | null }[];
  onDownload: (materialId: string) => void;
  downloadingId: string | null;
}) {
  return (
    <section className="mt-6 rounded-xl border border-border p-4">
      <h3 className="flex items-center gap-2 font-semibold">
        <FileText className="h-4 w-4 text-primary" /> {title}
      </h3>
      <ul className="mt-3 space-y-2">
        {items.map((m) => {
          // O download passa pelo servidor (URL assinada de 1h): file_url é um
          // caminho do bucket, não uma URL — ligar direto caía em 404.
          const hasFile = !!(m.file_url ?? m.external_url);
          return (
            <li key={m.id} className="flex items-center gap-3 rounded-lg bg-muted/50 px-3 py-2 text-sm">
              {m.kind === "link" ? <Link2 className="h-4 w-4 shrink-0 text-muted-foreground" /> : <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />}
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{m.title}</p>
                <p className="text-xs text-muted-foreground">
                  {kindLabel(m.kind)}{m.file_size_bytes ? ` · ${fmtSize(m.file_size_bytes)}` : ""}
                  {m.description ? ` · ${m.description}` : ""}
                </p>
              </div>
              {hasFile ? (
                <button
                  type="button"
                  onClick={() => onDownload(m.id)}
                  disabled={downloadingId === m.id}
                  className="inline-flex shrink-0 items-center gap-1 font-medium text-primary hover:underline disabled:opacity-50"
                >
                  {downloadingId === m.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />} Baixar
                </button>
              ) : (
                <span className="text-xs text-muted-foreground">sem arquivo</span>
              )}
            </li>
          );
        })}
      </ul>
    </section>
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
