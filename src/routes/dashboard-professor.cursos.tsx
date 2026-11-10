import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import {
  BookOpen,
  Plus,
  Search,
  Archive,
  CheckCircle2,
  Clock,
  Trash2,
  ArrowRight,
} from "lucide-react";
import { RoleGuard } from "@/components/RoleGuard";
import { TeacherLayout } from "@/components/layouts/TeacherLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  listMyCourses,
  createMyCourse,
  deleteMyCourse,
  setMyCourseStatus,
} from "@/lib/teacher-courses.functions";

export const Route = createFileRoute("/dashboard-professor/cursos")({
  component: Page,
  head: () => ({
    meta: [{ title: "Cursos · PROVAZ" }, { name: "robots", content: "noindex,nofollow" }],
  }),
});

type Course = {
  id: string;
  title: string;
  subject: string;
  area: string | null;
  level: string;
  status: string;
  is_free: boolean;
  updated_at: string;
  cover_url: string | null;
  total_lessons: number;
  total_students: number;
};

function Page() {
  return (
    <RoleGuard allow={["super_admin", "admin", "teacher"]}>
      <TeacherLayout>
        <CoursesList />
      </TeacherLayout>
    </RoleGuard>
  );
}

function CoursesList() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"all" | "draft" | "pending_review" | "published" | "rejected" | "archived">("all");
  const list = useServerFn(listMyCourses);
  const { data, isLoading } = useQuery({
    queryKey: ["my-courses", search, status],
    queryFn: () => list({ data: { search: search || undefined, status } }),
  });

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <header className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-4 sm:flex sm:flex-wrap sm:justify-between">
        <div className="min-w-0">
          <div className="text-[11px] tracking-[0.25em] text-cyan-400 font-bold">ENSINO</div>
          <h1 className="text-2xl sm:text-3xl font-display font-bold mt-1">Meus cursos</h1>
          <p className="text-sm text-white/50 mt-1">
            Crie cursos organizados em módulos e aulas, com drag-and-drop.
          </p>
        </div>
        <CreateCourseDialog />
      </header>

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-white/40" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar curso…"
            className="pl-9 bg-white/[0.03] border-white/10 text-white placeholder:text-white/30"
          />
        </div>
        <Select value={status} onValueChange={(v) => setStatus(v as typeof status)}>
          <SelectTrigger className="w-[180px] bg-white/[0.03] border-white/10 text-white">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos</SelectItem>
            <SelectItem value="draft">Rascunho</SelectItem>
            <SelectItem value="published">Publicado</SelectItem>
            <SelectItem value="pending_review">Em revisão</SelectItem>
            <SelectItem value="rejected">Reprovado</SelectItem>
            <SelectItem value="archived">Arquivado</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <div className="text-white/40 text-sm">Carregando…</div>
      ) : !data?.courses.length ? (
        <EmptyState />
      ) : (
        <section className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {(data.courses as Course[]).map((c) => (
            <CourseCard key={c.id} c={c} />
          ))}
        </section>
      )}
    </div>
  );
}

function EmptyState() {
  return (
    <div className="p-10 rounded-2xl border border-white/10 bg-white/[0.02] text-center">
      <BookOpen className="w-10 h-10 mx-auto text-cyan-400" />
      <div className="font-semibold mt-3">Nenhum curso ainda</div>
      <div className="text-sm text-white/50 mt-1">
        Crie seu primeiro curso e organize módulos e aulas.
      </div>
    </div>
  );
}

const AREA_LABEL: Record<string, string> = {
  matematica: "Matemática",
  linguagens: "Linguagens",
  humanas: "Humanas",
  natureza: "Natureza",
  redacao: "Redação",
};

function statusBadge(s: string) {
  if (s === "published")
    return {
      label: "Publicado",
      cls: "bg-emerald-400/15 text-emerald-300 border-emerald-400/30",
      icon: CheckCircle2,
    };
  if (s === "archived")
    return { label: "Arquivado", cls: "bg-white/10 text-white/60 border-white/20", icon: Archive };
  if (s === "pending_review")
    return { label: "Em revisão", cls: "bg-sky-400/15 text-sky-300 border-sky-400/30", icon: Clock };
  if (s === "rejected")
    return { label: "Reprovado", cls: "bg-rose-400/15 text-rose-300 border-rose-400/30", icon: Archive };
  return {
    label: "Rascunho",
    cls: "bg-amber-400/15 text-amber-300 border-amber-400/30",
    icon: Clock,
  };
}

function CourseCard({ c }: { c: Course }) {
  const qc = useQueryClient();
  const del = useServerFn(deleteMyCourse);
  const setStatusFn = useServerFn(setMyCourseStatus);
  const delMut = useMutation({
    mutationFn: () => del({ data: { id: c.id } }),
    onSuccess: () => {
      toast.success("Curso excluído");
      qc.invalidateQueries({ queryKey: ["my-courses"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const publishMut = useMutation({
    mutationFn: (status: "draft" | "archived") =>
      setStatusFn({ data: { id: c.id, status } }),
    onSuccess: () => {
      toast.success("Status atualizado");
      qc.invalidateQueries({ queryKey: ["my-courses"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const badge = statusBadge(c.status);

  return (
    <article className="p-5 rounded-2xl border border-white/10 bg-white/[0.02] hover:bg-white/[0.04] transition-colors flex flex-col gap-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-xs text-white/40 uppercase tracking-wider flex items-center gap-1.5">
            {c.subject}
            {c.area && (
              <span className="px-1.5 py-0.5 rounded bg-primary/15 text-primary normal-case tracking-normal text-[10px]">
                {AREA_LABEL[c.area] ?? c.area}
              </span>
            )}
          </div>
          <h3 className="font-semibold truncate mt-0.5">{c.title}</h3>
        </div>
        <Badge variant="outline" className={`shrink-0 ${badge.cls}`}>
          <badge.icon className="w-3 h-3 mr-1" />
          {badge.label}
        </Badge>
      </div>

      <div className="flex items-center gap-4 text-xs text-white/50">
        <span>{c.total_lessons ?? 0} aulas</span>
        <span>•</span>
        <span>{c.total_students ?? 0} alunos</span>
        <span>•</span>
        <span className="capitalize">{c.level}</span>
      </div>

      <div className="flex items-center gap-2 mt-auto">
        <Button asChild size="sm" variant="secondary" className="flex-1">
          <Link to="/dashboard-professor/cursos/$id" params={{ id: c.id }}>
            Editar
            <ArrowRight className="w-3.5 h-3.5 ml-1" />
          </Link>
        </Button>
        {c.status !== "published" ? null : (
          <Button
            size="sm"
            variant="outline"
            onClick={() => publishMut.mutate("archived")}
            disabled={publishMut.isPending}
          >
            Arquivar
          </Button>
        )}
        <Button
          size="icon"
          variant="ghost"
          className="text-red-400 hover:text-red-300"
          onClick={() => {
            if (confirm(`Excluir "${c.title}"?`)) delMut.mutate();
          }}
        >
          <Trash2 className="w-4 h-4" />
        </Button>
      </div>
    </article>
  );
}

function CreateCourseDialog() {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [area, setArea] = useState<
    "matematica" | "linguagens" | "humanas" | "natureza" | "redacao" | "none"
  >("none");
  const [level, setLevel] = useState<"iniciante" | "intermediario" | "avancado">("iniciante");
  const create = useServerFn(createMyCourse);
  const qc = useQueryClient();
  const mut = useMutation({
    mutationFn: () =>
      create({
        data: { title, subject, area: area === "none" ? undefined : area, level, is_free: true },
      }),
    onSuccess: () => {
      toast.success("Curso criado");
      qc.invalidateQueries({ queryKey: ["my-courses"] });
      setOpen(false);
      setTitle("");
      setSubject("");
      setArea("none");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="gap-2">
          <Plus className="w-4 h-4" /> Novo curso
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Novo curso</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <label className="text-xs text-white/60">Título</label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Redação nota 1000"
            />
          </div>
          <div>
            <label className="text-xs text-white/60">Matéria</label>
            <Input
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Redação"
            />
          </div>
          <div>
            <label className="text-xs text-white/60">Área do ENEM</label>
            <Select value={area} onValueChange={(v) => setArea(v as typeof area)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Não vincular a uma área</SelectItem>
                <SelectItem value="matematica">Matemática</SelectItem>
                <SelectItem value="linguagens">Linguagens</SelectItem>
                <SelectItem value="humanas">Ciências Humanas</SelectItem>
                <SelectItem value="natureza">Ciências da Natureza</SelectItem>
                <SelectItem value="redacao">Redação</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-[11px] text-white/40 mt-1">
              Usado para recomendar esta aula aos alunos com base no teste de nível.
            </p>
          </div>
          <div>
            <label className="text-xs text-white/60">Nível</label>
            <Select value={level} onValueChange={(v) => setLevel(v as typeof level)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="iniciante">Iniciante</SelectItem>
                <SelectItem value="intermediario">Intermediário</SelectItem>
                <SelectItem value="avancado">Avançado</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter>
          <Button
            onClick={() => mut.mutate()}
            disabled={mut.isPending || title.trim().length < 2 || subject.trim().length < 2}
          >
            {mut.isPending ? "Criando…" : "Criar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
