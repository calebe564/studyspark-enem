import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  ClipboardList,
  Plus,
  Search,
  Pencil,
  Trash2,
  Archive,
  CheckCircle2,
  FileText,
  X,
  Copy,
  Upload,
} from "lucide-react";
import { RoleGuard } from "@/components/RoleGuard";
import { TeacherLayout } from "@/components/layouts/TeacherLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { PageHeader, StatusBadge, EmptyState } from "@/components/core";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import {
  listMyQuestions,
  createMyQuestion,
  updateMyQuestion,
  setMyQuestionStatus,
  deleteMyQuestion,
  listMyCoursesForPicker,
  listMyQuestionFacets,
  bulkImportMyQuestions,
  duplicateMyQuestion,
} from "@/lib/teacher-questions.functions";

export const Route = createFileRoute("/dashboard-professor/banco-questoes")({
  component: Page,
  head: () => ({
    meta: [
      { title: "Banco de questões · PROVAZ" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
});

type Choice = { key: string; text: string };
type Question = {
  id: string;
  course_id: string | null;
  lesson_id: string | null;
  subject: string | null;
  topic: string | null;
  area: string | null;
  competency: string | null;
  skill: string | null;
  year: number | null;
  image_url: string | null;
  source: string | null;
  difficulty: "facil" | "media" | "dificil";
  type: "multiple_choice" | "true_false" | "discursive";
  statement: string;
  explanation: string | null;
  choices: Choice[];
  correct_answer: string | null;
  tags: string[];
  points: number;
  status: "draft" | "published" | "archived";
  updated_at: string;
};

const emptyForm = {
  id: "",
  course_id: "",
  lesson_id: "",
  subject: "",
  topic: "",
  area: "",
  competency: "",
  skill: "",
  year: "",
  image_url: "",
  source: "",
  difficulty: "media" as Question["difficulty"],
  type: "multiple_choice" as Question["type"],
  statement: "",
  explanation: "",
  choices: [
    { key: "A", text: "" },
    { key: "B", text: "" },
    { key: "C", text: "" },
    { key: "D", text: "" },
  ] as Choice[],
  correct_answer: "",
  tags: [] as string[],
  points: 1,
};

const diffLabels: Record<Question["difficulty"], string> = {
  facil: "Fácil",
  media: "Média",
  dificil: "Difícil",
};
const typeLabels: Record<Question["type"], string> = {
  multiple_choice: "Múltipla escolha",
  true_false: "V/F",
  discursive: "Discursiva",
};
const statusTones = {
  draft: "warning",
  published: "success",
  archived: "muted",
} as const;

function Page() {
  const qc = useQueryClient();
  const listFn = useServerFn(listMyQuestions);
  const pickerFn = useServerFn(listMyCoursesForPicker);
  const createFn = useServerFn(createMyQuestion);
  const updateFn = useServerFn(updateMyQuestion);
  const setStatusFn = useServerFn(setMyQuestionStatus);
  const deleteFn = useServerFn(deleteMyQuestion);
  const facetsFn = useServerFn(listMyQuestionFacets);
  const importFn = useServerFn(bulkImportMyQuestions);
  const duplicateFn = useServerFn(duplicateMyQuestion);

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"all" | Question["status"]>("all");
  const [difficulty, setDifficulty] = useState<"all" | Question["difficulty"]>("all");
  const [courseFilter, setCourseFilter] = useState<string>("all");
  const [subjectFilter, setSubjectFilter] = useState<string>("all");
  const [areaFilter, setAreaFilter] = useState<string>("all");
  const [competencyFilter, setCompetencyFilter] = useState<string>("all");
  const [yearFilter, setYearFilter] = useState<string>("all");
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState("");
  const [importPublish, setImportPublish] = useState(false);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [tagInput, setTagInput] = useState("");
  const isEditing = Boolean(form.id);

  const questionsQuery = useQuery({
    queryKey: [
      "teacher-questions",
      { search, status, difficulty, courseFilter, subjectFilter, areaFilter, competencyFilter, yearFilter },
    ],
    queryFn: () =>
      listFn({
        data: {
          search: search || undefined,
          status,
          difficulty,
          course_id: courseFilter === "all" ? undefined : courseFilter,
          subject: subjectFilter === "all" ? undefined : subjectFilter,
          area: areaFilter === "all" ? undefined : areaFilter,
          competency: competencyFilter === "all" ? undefined : competencyFilter,
          year: yearFilter === "all" ? undefined : Number(yearFilter),
        },
      }),
  });

  const facetsQuery = useQuery({
    queryKey: ["teacher-questions-facets"],
    queryFn: () => facetsFn(),
  });
  const facets = facetsQuery.data ?? { subjects: [], areas: [], competencies: [], years: [] };

  const pickerQuery = useQuery({
    queryKey: ["teacher-questions-picker"],
    queryFn: () => pickerFn(),
  });

  const courses = pickerQuery.data?.courses ?? [];
  const lessons = pickerQuery.data?.lessons ?? [];
  const filteredLessons = useMemo(
    () => lessons.filter((l) => !form.course_id || l.course_id === form.course_id),
    [lessons, form.course_id],
  );

  const questions = (questionsQuery.data?.questions ?? []) as unknown as Question[];

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["teacher-questions"] });
    qc.invalidateQueries({ queryKey: ["teacher-questions-facets"] });
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        course_id: form.course_id || null,
        lesson_id: form.lesson_id || null,
        subject: form.subject || null,
        topic: form.topic || null,
        area: form.area || null,
        competency: form.competency || null,
        skill: form.skill || null,
        year: form.year ? Number(form.year) : null,
        image_url: form.image_url || null,
        source: form.source || null,
        difficulty: form.difficulty,
        type: form.type,
        statement: form.statement,
        explanation: form.explanation || null,
        choices: form.type === "discursive" ? [] : form.choices.filter((c) => c.text.trim()),
        correct_answer: form.correct_answer || null,
        tags: form.tags,
        points: Number(form.points) || 1,
      };
      if (isEditing) {
        return updateFn({ data: { id: form.id, ...payload } });
      }
      return createFn({ data: payload });
    },
    onSuccess: () => {
      toast.success(isEditing ? "Questão atualizada" : "Questão criada");
      setDialogOpen(false);
      setForm(emptyForm);
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message || "Erro ao salvar"),
  });

  const statusMutation = useMutation({
    mutationFn: (v: { id: string; status: Question["status"] }) =>
      setStatusFn({ data: v }),
    onSuccess: (_, v) => {
      toast.success(
        v.status === "published"
          ? "Questão publicada"
          : v.status === "archived"
          ? "Questão arquivada"
          : "Voltou para rascunho",
      );
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message || "Erro"),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteFn({ data: { id } }),
    onSuccess: () => {
      toast.success("Questão excluída");
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message || "Erro"),
  });

  const duplicateMutation = useMutation({
    mutationFn: (id: string) => duplicateFn({ data: { id } }),
    onSuccess: () => {
      toast.success("Questão duplicada");
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message || "Erro ao duplicar"),
  });

  const importMutation = useMutation({
    mutationFn: async () => {
      const parsed = parseBulkQuestions(importText);
      if (parsed.length === 0) throw new Error("Nenhuma questão válida encontrada");
      return importFn({ data: { questions: parsed, publish: importPublish } });
    },
    onSuccess: (res) => {
      toast.success(`${res.imported} questões importadas`);
      setImportOpen(false);
      setImportText("");
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message || "Erro na importação"),
  });

  const openCreate = () => {
    setForm(emptyForm);
    setTagInput("");
    setDialogOpen(true);
  };

  const openEdit = (q: Question) => {
    setForm({
      id: q.id,
      course_id: q.course_id ?? "",
      lesson_id: q.lesson_id ?? "",
      subject: q.subject ?? "",
      topic: q.topic ?? "",
      area: q.area ?? "",
      competency: q.competency ?? "",
      skill: q.skill ?? "",
      year: q.year ? String(q.year) : "",
      image_url: q.image_url ?? "",
      source: q.source ?? "",
      difficulty: q.difficulty,
      type: q.type,
      statement: q.statement,
      explanation: q.explanation ?? "",
      choices:
        q.choices?.length > 0
          ? q.choices
          : [
              { key: "A", text: "" },
              { key: "B", text: "" },
              { key: "C", text: "" },
              { key: "D", text: "" },
            ],
      correct_answer: q.correct_answer ?? "",
      tags: q.tags ?? [],
      points: q.points,
    });
    setTagInput("");
    setDialogOpen(true);
  };

  const addTag = () => {
    const t = tagInput.trim();
    if (!t || form.tags.includes(t) || form.tags.length >= 20) return;
    setForm((f) => ({ ...f, tags: [...f.tags, t] }));
    setTagInput("");
  };

  const removeTag = (t: string) =>
    setForm((f) => ({ ...f, tags: f.tags.filter((x) => x !== t) }));

  return (
    <RoleGuard allow={["super_admin", "admin", "teacher"]}>
      <TeacherLayout>
        <div className="space-y-6">
          <PageHeader
            eyebrow="Avaliação"
            title="Banco de questões"
            description="Crie, edite, publique e reutilize questões nos seus cursos e aulas."
            className="pb-4 mb-0"
            actions={
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" className="gap-2" onClick={() => setImportOpen(true)}>
                  <Upload className="h-4 w-4" /> Importar em massa
                </Button>
                <Button onClick={openCreate} className="gap-2">
                  <Plus className="h-4 w-4" /> Nova questão
                </Button>
              </div>
            }
          />

          {/* Filters */}
          <Card className="p-4">
            <div className="grid gap-3 md:grid-cols-4">
              <div className="relative md:col-span-2">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar no enunciado…"
                  className="pl-9"
                />
              </div>
              <Select value={status} onValueChange={(v) => setStatus(v as typeof status)}>
                <SelectTrigger><SelectValue placeholder="Status" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos os status</SelectItem>
                  <SelectItem value="draft">Rascunho</SelectItem>
                  <SelectItem value="published">Publicadas</SelectItem>
                  <SelectItem value="archived">Arquivadas</SelectItem>
                </SelectContent>
              </Select>
              <Select value={difficulty} onValueChange={(v) => setDifficulty(v as typeof difficulty)}>
                <SelectTrigger><SelectValue placeholder="Dificuldade" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas as dificuldades</SelectItem>
                  <SelectItem value="facil">Fácil</SelectItem>
                  <SelectItem value="media">Média</SelectItem>
                  <SelectItem value="dificil">Difícil</SelectItem>
                </SelectContent>
              </Select>
              <Select value={courseFilter} onValueChange={setCourseFilter}>
                <SelectTrigger><SelectValue placeholder="Curso" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos os cursos</SelectItem>
                  {courses.map((c) => (
                    <SelectItem key={c.id} value={c.id}>{c.title}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={subjectFilter} onValueChange={setSubjectFilter}>
                <SelectTrigger><SelectValue placeholder="Matéria" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas as matérias</SelectItem>
                  {facets.subjects.map((s) => (
                    <SelectItem key={s} value={s}>{s}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={areaFilter} onValueChange={setAreaFilter}>
                <SelectTrigger><SelectValue placeholder="Área" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas as áreas</SelectItem>
                  {facets.areas.map((a) => (
                    <SelectItem key={a} value={a}>{a}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={competencyFilter} onValueChange={setCompetencyFilter}>
                <SelectTrigger><SelectValue placeholder="Competência" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas as competências</SelectItem>
                  {facets.competencies.map((c) => (
                    <SelectItem key={c} value={c}>{c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={yearFilter} onValueChange={setYearFilter}>
                <SelectTrigger><SelectValue placeholder="Ano" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos os anos</SelectItem>
                  {facets.years.map((y) => (
                    <SelectItem key={y} value={String(y)}>{y}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </Card>

          {/* List */}
          <div className="space-y-3">
            {questionsQuery.isLoading ? (
              <Card className="p-8 text-center text-body-sm text-muted-foreground">Carregando…</Card>
            ) : questions.length === 0 ? (
              <Card>
                <EmptyState
                  icon={<FileText className="h-5 w-5" />}
                  title="Nenhuma questão encontrada"
                  description="Ajuste os filtros ou crie a primeira questão do seu banco."
                  action={
                    <Button onClick={openCreate} className="gap-2">
                      <Plus className="h-4 w-4" /> Nova questão
                    </Button>
                  }
                />
              </Card>
            ) : (
              questions.map((q) => {
                const course = courses.find((c) => c.id === q.course_id);
                const lesson = lessons.find((l) => l.id === q.lesson_id);
                return (
                  <motion.div
                    key={q.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                  >
                    <Card className="p-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="mb-2 flex flex-wrap items-center gap-2">
                            <StatusBadge dot tone={statusTones[q.status]}>
                              {q.status === "draft"
                                ? "Rascunho"
                                : q.status === "published"
                                ? "Publicada"
                                : "Arquivada"}
                            </StatusBadge>
                            <Badge variant="outline">{typeLabels[q.type]}</Badge>
                            <Badge variant="outline">{diffLabels[q.difficulty]}</Badge>
                            {q.subject && <Badge variant="secondary">{q.subject}</Badge>}
                            {q.area && <Badge variant="outline">{q.area}</Badge>}
                            {q.year && <Badge variant="outline">ENEM {q.year}</Badge>}
                            {q.competency && <Badge variant="outline">C: {q.competency}</Badge>}
                            {q.skill && <Badge variant="outline">H: {q.skill}</Badge>}
                            {q.points > 0 && (
                              <span className="text-xs text-muted-foreground">
                                {q.points} pt{q.points === 1 ? "" : "s"}
                              </span>
                            )}
                          </div>
                          <div className="flex gap-3">
                            {q.image_url && (
                              <img
                                src={q.image_url}
                                alt="Imagem de apoio da questão"
                                loading="lazy"
                                className="h-16 w-16 shrink-0 rounded-md border object-cover"
                              />
                            )}
                            <p className="line-clamp-2 text-body-sm text-foreground">{q.statement}</p>
                          </div>
                          {(course || lesson) && (
                            <p className="mt-1 text-xs text-muted-foreground">
                              {course?.title}
                              {lesson ? ` · ${lesson.title}` : ""}
                            </p>
                          )}
                          {q.tags.length > 0 && (
                            <div className="mt-2 flex flex-wrap gap-1">
                              {q.tags.map((t) => (
                                <span
                                  key={t}
                                  className="rounded-full bg-muted px-2 py-0.5 text-xs"
                                >
                                  #{t}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          {q.status !== "published" ? (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                statusMutation.mutate({ id: q.id, status: "published" })
                              }
                            >
                              <CheckCircle2 className="mr-1 h-4 w-4" /> Publicar
                            </Button>
                          ) : (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                statusMutation.mutate({ id: q.id, status: "draft" })
                              }
                            >
                              Despublicar
                            </Button>
                          )}
                          <Button size="sm" variant="ghost" onClick={() => openEdit(q)}>
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            title="Duplicar"
                            onClick={() => duplicateMutation.mutate(q.id)}
                            disabled={duplicateMutation.isPending}
                          >
                            <Copy className="h-4 w-4" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() =>
                              statusMutation.mutate({ id: q.id, status: "archived" })
                            }
                          >
                            <Archive className="h-4 w-4" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-destructive"
                            onClick={() => {
                              if (confirm("Excluir esta questão?"))
                                deleteMutation.mutate(q.id);
                            }}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    </Card>
                  </motion.div>
                );
              })
            )}
          </div>
        </div>

        {/* Editor Dialog */}
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{isEditing ? "Editar questão" : "Nova questão"}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="grid gap-3 md:grid-cols-3">
                <div className="md:col-span-1">
                  <Label>Tipo</Label>
                  <Select
                    value={form.type}
                    onValueChange={(v) => setForm((f) => ({ ...f, type: v as Question["type"] }))}
                  >
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="multiple_choice">Múltipla escolha</SelectItem>
                      <SelectItem value="true_false">Verdadeiro / Falso</SelectItem>
                      <SelectItem value="discursive">Discursiva</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Dificuldade</Label>
                  <Select
                    value={form.difficulty}
                    onValueChange={(v) =>
                      setForm((f) => ({ ...f, difficulty: v as Question["difficulty"] }))
                    }
                  >
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="facil">Fácil</SelectItem>
                      <SelectItem value="media">Média</SelectItem>
                      <SelectItem value="dificil">Difícil</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Pontos</Label>
                  <Input
                    type="number"
                    min={0}
                    max={100}
                    value={form.points}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, points: Number(e.target.value) }))
                    }
                  />
                </div>
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                <div>
                  <Label>Matéria</Label>
                  <Input
                    value={form.subject}
                    onChange={(e) => setForm((f) => ({ ...f, subject: e.target.value }))}
                    placeholder="Ex: Matemática"
                  />
                </div>
                <div>
                  <Label>Tópico</Label>
                  <Input
                    value={form.topic}
                    onChange={(e) => setForm((f) => ({ ...f, topic: e.target.value }))}
                    placeholder="Ex: Funções quadráticas"
                  />
                </div>
              </div>

              <div className="grid gap-3 md:grid-cols-4">
                <div>
                  <Label>Área do conhecimento</Label>
                  <Input
                    value={form.area}
                    onChange={(e) => setForm((f) => ({ ...f, area: e.target.value }))}
                    placeholder="Ex: Ciências da Natureza"
                  />
                </div>
                <div>
                  <Label>Competência</Label>
                  <Input
                    value={form.competency}
                    onChange={(e) => setForm((f) => ({ ...f, competency: e.target.value }))}
                    placeholder="Ex: C5"
                  />
                </div>
                <div>
                  <Label>Habilidade</Label>
                  <Input
                    value={form.skill}
                    onChange={(e) => setForm((f) => ({ ...f, skill: e.target.value }))}
                    placeholder="Ex: H17"
                  />
                </div>
                <div>
                  <Label>Ano</Label>
                  <Input
                    type="number"
                    min={1990}
                    max={2100}
                    value={form.year}
                    onChange={(e) => setForm((f) => ({ ...f, year: e.target.value }))}
                    placeholder="Ex: 2023"
                  />
                </div>
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                <div>
                  <Label>Imagem (URL)</Label>
                  <Input
                    value={form.image_url}
                    onChange={(e) => setForm((f) => ({ ...f, image_url: e.target.value }))}
                    placeholder="https://…"
                  />
                  {form.image_url && (
                    <img
                      src={form.image_url}
                      alt="Pré-visualização da imagem da questão"
                      className="mt-2 max-h-40 rounded-md border object-contain"
                    />
                  )}
                </div>
                <div>
                  <Label>Fonte</Label>
                  <Input
                    value={form.source}
                    onChange={(e) => setForm((f) => ({ ...f, source: e.target.value }))}
                    placeholder="Ex: ENEM 2023 · Caderno Azul · Q. 132"
                  />
                </div>
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                <div>
                  <Label>Curso</Label>
                  <Select
                    value={form.course_id || "none"}
                    onValueChange={(v) =>
                      setForm((f) => ({
                        ...f,
                        course_id: v === "none" ? "" : v,
                        lesson_id: "",
                      }))
                    }
                  >
                    <SelectTrigger><SelectValue placeholder="Sem curso" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Sem curso</SelectItem>
                      {courses.map((c) => (
                        <SelectItem key={c.id} value={c.id}>{c.title}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Aula</Label>
                  <Select
                    value={form.lesson_id || "none"}
                    onValueChange={(v) =>
                      setForm((f) => ({ ...f, lesson_id: v === "none" ? "" : v }))
                    }
                    disabled={!form.course_id}
                  >
                    <SelectTrigger><SelectValue placeholder="Sem aula" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Sem aula</SelectItem>
                      {filteredLessons.map((l) => (
                        <SelectItem key={l.id} value={l.id}>{l.title}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div>
                <Label>Enunciado</Label>
                <Textarea
                  rows={4}
                  value={form.statement}
                  onChange={(e) => setForm((f) => ({ ...f, statement: e.target.value }))}
                  placeholder="Digite o enunciado da questão…"
                />
              </div>

              {form.type === "multiple_choice" && (
                <div>
                  <Label>Alternativas</Label>
                  <div className="space-y-2">
                    {form.choices.map((c, i) => (
                      <div key={c.key} className="flex gap-2">
                        <div className="flex w-10 items-center justify-center rounded-md border bg-muted text-sm font-medium">
                          {c.key}
                        </div>
                        <Input
                          value={c.text}
                          onChange={(e) => {
                            const next = [...form.choices];
                            next[i] = { ...c, text: e.target.value };
                            setForm((f) => ({ ...f, choices: next }));
                          }}
                          placeholder={`Alternativa ${c.key}`}
                        />
                      </div>
                    ))}
                  </div>
                  <div className="mt-2">
                    <Label>Resposta correta</Label>
                    <Select
                      value={form.correct_answer || ""}
                      onValueChange={(v) => setForm((f) => ({ ...f, correct_answer: v }))}
                    >
                      <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                      <SelectContent>
                        {form.choices.map((c) => (
                          <SelectItem key={c.key} value={c.key}>{c.key}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              )}

              {form.type === "true_false" && (
                <div>
                  <Label>Resposta correta</Label>
                  <Select
                    value={form.correct_answer || ""}
                    onValueChange={(v) => setForm((f) => ({ ...f, correct_answer: v }))}
                  >
                    <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="V">Verdadeiro</SelectItem>
                      <SelectItem value="F">Falso</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}

              {form.type === "discursive" && (
                <div>
                  <Label>Gabarito / resposta esperada</Label>
                  <Textarea
                    rows={3}
                    value={form.correct_answer}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, correct_answer: e.target.value }))
                    }
                  />
                </div>
              )}

              <div>
                <Label>Explicação / resolução</Label>
                <Textarea
                  rows={3}
                  value={form.explanation}
                  onChange={(e) => setForm((f) => ({ ...f, explanation: e.target.value }))}
                  placeholder="Opcional - comentário do professor."
                />
              </div>

              <div>
                <Label>Tags</Label>
                <div className="flex gap-2">
                  <Input
                    value={tagInput}
                    onChange={(e) => setTagInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addTag();
                      }
                    }}
                    placeholder="Adicionar tag e pressionar Enter"
                  />
                  <Button type="button" variant="outline" onClick={addTag}>
                    Adicionar
                  </Button>
                </div>
                {form.tags.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {form.tags.map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => removeTag(t)}
                        className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs hover:bg-muted/70"
                      >
                        #{t} <X className="h-3 w-3" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setDialogOpen(false)}>
                Cancelar
              </Button>
              <Button
                onClick={() => saveMutation.mutate()}
                disabled={saveMutation.isPending || form.statement.trim().length < 3}
              >
                {saveMutation.isPending ? "Salvando…" : isEditing ? "Salvar" : "Criar"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        {/* Bulk import dialog */}
        <Dialog open={importOpen} onOpenChange={setImportOpen}>
          <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Importação em massa</DialogTitle>
            </DialogHeader>
            <div className="space-y-3">
              <p className="text-body-sm text-muted-foreground">
                Cole um <strong>JSON</strong> (array de questões) ou um <strong>CSV</strong> com cabeçalho.
                Colunas aceitas: statement, image_url, a, b, c, d, e, correct_answer, explanation,
                competency, skill, subject, topic, area, year, difficulty, points, source.
              </p>
              <Textarea
                rows={12}
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                placeholder={'statement,a,b,c,d,e,correct_answer,subject,competency,skill,year,difficulty\n"Qual o valor de x?","1","2","3","4","5",B,Matemática,C5,H17,2023,media'}
                className="font-mono text-xs"
              />
              <label className="flex items-center gap-2 text-body-sm">
                <input
                  type="checkbox"
                  checked={importPublish}
                  onChange={(e) => setImportPublish(e.target.checked)}
                />
                Publicar as questões importadas imediatamente
              </label>
            </div>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setImportOpen(false)}>
                Cancelar
              </Button>
              <Button
                onClick={() => importMutation.mutate()}
                disabled={importMutation.isPending || importText.trim().length < 5}
              >
                {importMutation.isPending ? "Importando…" : "Importar"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </TeacherLayout>
    </RoleGuard>
  );
}

type BulkQuestion = {
  statement: string;
  image_url: string | null;
  subject: string | null;
  topic: string | null;
  area: string | null;
  competency: string | null;
  skill: string | null;
  source: string | null;
  year: number | null;
  difficulty: Question["difficulty"];
  type: Question["type"];
  explanation: string | null;
  choices: Choice[];
  correct_answer: string | null;
  tags: string[];
  points: number;
};

function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') {
        quoted = false;
      } else cur += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === "," || ch === ";") {
      out.push(cur.trim());
      cur = "";
    } else cur += ch;
  }
  out.push(cur.trim());
  return out;
}

function normalizeBulkRow(raw: Record<string, unknown>): BulkQuestion | null {
  const str = (k: string) => {
    const v = raw[k];
    return typeof v === "string" ? v.trim() : typeof v === "number" ? String(v) : "";
  };
  const statement = str("statement") || str("enunciado");
  if (statement.length < 3) return null;

  let choices: Choice[] = [];
  if (Array.isArray(raw.choices)) {
    choices = (raw.choices as unknown[])
      .map((c, i) => {
        if (typeof c === "string") return { key: String.fromCharCode(65 + i), text: c.trim() };
        const obj = c as { key?: string; text?: string };
        return { key: (obj.key ?? String.fromCharCode(65 + i)).trim(), text: (obj.text ?? "").trim() };
      })
      .filter((c) => c.text.length > 0);
  } else {
    choices = ["a", "b", "c", "d", "e"]
      .map((k, i) => ({ key: String.fromCharCode(65 + i), text: str(k) }))
      .filter((c) => c.text.length > 0);
  }

  const diffRaw = (str("difficulty") || str("dificuldade")).toLowerCase();
  const difficulty: Question["difficulty"] =
    diffRaw.startsWith("f") ? "facil" : diffRaw.startsWith("d") ? "dificil" : "media";

  const yearNum = Number(str("year") || str("ano"));
  const pointsNum = Number(str("points") || str("pontos"));
  const tagsRaw = raw.tags;

  return {
    statement: statement.slice(0, 8000),
    image_url: (str("image_url") || str("imagem")) || null,
    subject: (str("subject") || str("materia") || str("matéria")) || null,
    topic: (str("topic") || str("assunto")) || null,
    area: str("area") || str("área") || null,
    competency: (str("competency") || str("competencia") || str("competência")) || null,
    skill: (str("skill") || str("habilidade")) || null,
    source: (str("source") || str("fonte")) || null,
    year: Number.isFinite(yearNum) && yearNum >= 1990 && yearNum <= 2100 ? yearNum : null,
    difficulty,
    type: choices.length > 0 ? "multiple_choice" : "discursive",
    explanation: (str("explanation") || str("explicacao") || str("explicação")) || null,
    choices,
    correct_answer:
      (str("correct_answer") || str("resposta") || str("gabarito")).toUpperCase() || null,
    tags: Array.isArray(tagsRaw)
      ? (tagsRaw as unknown[]).map((t) => String(t).trim()).filter(Boolean).slice(0, 20)
      : [],
    points: Number.isFinite(pointsNum) && pointsNum > 0 ? Math.min(pointsNum, 100) : 1,
  };
}

export function parseBulkQuestions(text: string): BulkQuestion[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  if (trimmed.startsWith("[") || trimmed.startsWith("{")) {
    const parsed = JSON.parse(trimmed);
    const arr = Array.isArray(parsed) ? parsed : [parsed];
    return arr
      .map((r) => normalizeBulkRow(r as Record<string, unknown>))
      .filter((r): r is BulkQuestion => r !== null);
  }
  const lines = trimmed.split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 2) return [];
  const headers = splitCsvLine(lines[0]).map((h) => h.toLowerCase());
  return lines
    .slice(1)
    .map((line) => {
      const cells = splitCsvLine(line);
      const row: Record<string, unknown> = {};
      headers.forEach((h, i) => (row[h] = cells[i] ?? ""));
      return normalizeBulkRow(row);
    })
    .filter((r): r is BulkQuestion => r !== null);
}
