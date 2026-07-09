import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { FileText, Video, ChevronRight } from "lucide-react";
import { RoleGuard } from "@/components/RoleGuard";
import { TeacherLayout } from "@/components/layouts/TeacherLayout";
import { listMyCourses, getMyCourseTree } from "@/lib/teacher-courses.functions";
import { useState } from "react";

export const Route = createFileRoute("/dashboard-professor/estudio")({
  component: Page,
  head: () => ({
    meta: [
      { title: "Estúdio · PROVAZ" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
});

function Page() {
  return (
    <RoleGuard allow={["super_admin", "admin", "teacher"]}>
      <TeacherLayout>
        <Studio />
      </TeacherLayout>
    </RoleGuard>
  );
}

function Studio() {
  const list = useServerFn(listMyCourses);
  const { data, isLoading } = useQuery({
    queryKey: ["studio-course-list"],
    queryFn: () => list({ data: { status: "all" } }),
  });
  const courses = data?.courses ?? [];
  const [openId, setOpenId] = useState<string | null>(null);

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-5xl">
      <header className="space-y-1">
        <div className="flex items-center gap-2 text-xs uppercase tracking-widest text-violet-400">
          <Video className="w-4 h-4" /> ENSINO · Estúdio
        </div>
        <h1 className="text-2xl md:text-3xl font-bold">Editor de aulas</h1>
        <p className="text-white/60 text-sm max-w-2xl">
          Envie vídeos e PDFs direto na aula. Selecione um curso para abrir suas
          aulas no editor completo.
        </p>
      </header>

      {isLoading ? (
        <div className="text-white/50 text-sm">Carregando cursos…</div>
      ) : courses.length === 0 ? (
        <div className="rounded-xl border border-dashed border-white/10 p-8 text-center text-white/60">
          Você ainda não tem cursos.{" "}
          <Link to="/dashboard-professor/cursos" className="text-cyan-300 underline">
            Criar meu primeiro curso
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {courses.map((c: { id: string; title: string; status: string }) => (
            <CourseCard
              key={c.id}
              course={c}
              open={openId === c.id}
              onToggle={() => setOpenId(openId === c.id ? null : c.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function CourseCard({
  course,
  open,
  onToggle,
}: {
  course: { id: string; title: string; status: string };
  open: boolean;
  onToggle: () => void;
}) {
  const getTree = useServerFn(getMyCourseTree);
  const { data, isLoading } = useQuery({
    queryKey: ["studio-course-tree", course.id],
    queryFn: () => getTree({ data: { courseId: course.id } }),
    enabled: open,
  });
  const lessons = data?.lessons ?? [];

  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.02]">
      <button
        onClick={onToggle}
        className="w-full flex items-center justify-between p-4 hover:bg-white/[0.03] transition-colors"
      >
        <div className="text-left">
          <div className="font-semibold">{course.title}</div>
          <div className="text-xs text-white/50">Status: {course.status}</div>
        </div>
        <ChevronRight
          className={`w-5 h-5 text-white/40 transition-transform ${open ? "rotate-90" : ""}`}
        />
      </button>
      {open && (
        <div className="border-t border-white/5 p-3 space-y-1">
          {isLoading ? (
            <div className="text-sm text-white/50 p-2">Carregando aulas…</div>
          ) : lessons.length === 0 ? (
            <div className="text-sm text-white/40 p-2">
              Nenhuma aula.{" "}
              <Link
                to="/dashboard-professor/cursos/$id"
                params={{ id: course.id }}
                className="text-cyan-300 underline"
              >
                Adicionar
              </Link>
            </div>
          ) : (
            lessons.map((l: { id: string; title: string; video_url: string | null }) => (
              <Link
                key={l.id}
                to="/dashboard-professor/aula/$lessonId"
                params={{ lessonId: l.id }}
                className="flex items-center gap-3 p-2 rounded-lg hover:bg-white/[0.04] transition-colors"
              >
                <div className="w-8 h-8 rounded-md bg-cyan-500/10 border border-cyan-500/20 grid place-items-center">
                  {l.video_url ? (
                    <Video className="w-4 h-4 text-cyan-300" />
                  ) : (
                    <FileText className="w-4 h-4 text-white/50" />
                  )}
                </div>
                <span className="flex-1 text-sm truncate">{l.title}</span>
                <span className="text-xs text-white/40">
                  {l.video_url ? "com vídeo" : "sem vídeo"}
                </span>
              </Link>
            ))
          )}
        </div>
      )}
    </div>
  );
}
