import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { RoleGuard } from "@/components/RoleGuard";
import { TeacherLayout } from "@/components/layouts/TeacherLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  ArrowLeft,
  Copy,
  Link2,
  RefreshCw,
  Search,
  Send,
  Trash2,
  UserMinus,
  UserPlus,
  Users,
} from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { getClassDetail, parseMaxStudentsInput, regenerateInviteCode, removeMember, updateClass } from "@/lib/classes.functions";
import {
  addStudentByEmail,
  createClassEssayPrompt,
  createClassExam,
  deleteClassMessage,
  getClassOverview,
  getClassRanking,
  listClassAttendance,
  listClassEssays,
  listClassExams,
  listClassMessages,
  listClassStudents,
  sendClassMessage,
  setAttendance,
  setClassArchived,
  setExamClass,
} from "@/lib/classes-manage.functions";
import { ClassQrCode } from "@/components/turmas/ClassQrCode";

export const Route = createFileRoute("/dashboard-professor/turmas/$id")({
  component: () => (
    <RoleGuard allow={["super_admin", "admin", "teacher"]}>
      <Detail />
    </RoleGuard>
  ),
  head: () => ({
    meta: [
      { title: "Gerenciar turma · Professor" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
});

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

function Detail() {
  const { id } = Route.useParams();
  const fetchOverview = useServerFn(getClassOverview);
  const { data, isLoading } = useQuery({
    queryKey: ["class-overview", id],
    queryFn: () => fetchOverview({ data: { class_id: id } }),
  });

  if (isLoading || !data) {
    return (
      <TeacherLayout>
        <div className="p-10 text-white/40">Carregando…</div>
      </TeacherLayout>
    );
  }

  const cls = data.class;
  const inviteUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/turma/${cls.invite_code}`
      : `/turma/${cls.invite_code}`;

  return (
    <TeacherLayout>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <Link
          to="/dashboard-professor/turmas"
          className="inline-flex items-center gap-2 text-sm text-white/60 hover:text-white"
        >
          <ArrowLeft className="w-4 h-4" /> Voltar para turmas
        </Link>

        <header className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <div className="text-[11px] tracking-[0.25em] text-white/40 font-bold">TURMA</div>
            <h1 className="text-3xl font-display font-bold mt-1">{cls.name}</h1>
            <div className="text-sm text-white/50 mt-1">
              {cls.subject ? `${cls.subject} · ` : ""}
              Professor: {cls.owner_name ?? "—"} · Criada em{" "}
              {new Date(cls.created_at).toLocaleDateString("pt-BR")}
            </div>
          </div>
          {cls.archived_at ? (
            <Badge variant="secondary">Arquivada</Badge>
          ) : (
            <Badge className="bg-emerald-500/15 text-emerald-300 border-emerald-500/30">Ativa</Badge>
          )}
        </header>

        <Tabs defaultValue="overview">
          <TabsList className="flex flex-wrap h-auto">
            <TabsTrigger value="overview">Visão geral</TabsTrigger>
            <TabsTrigger value="students">Alunos</TabsTrigger>
            <TabsTrigger value="exams">Simulados</TabsTrigger>
            <TabsTrigger value="essays">Redações</TabsTrigger>
            <TabsTrigger value="attendance">Frequência</TabsTrigger>
            <TabsTrigger value="ranking">Ranking</TabsTrigger>
            <TabsTrigger value="chat">Mensagens</TabsTrigger>
            <TabsTrigger value="settings">Configurações</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="pt-6">
            <OverviewTab id={id} inviteUrl={inviteUrl} data={data} />
          </TabsContent>
          <TabsContent value="students" className="pt-6">
            <StudentsTab id={id} />
          </TabsContent>
          <TabsContent value="exams" className="pt-6">
            <ExamsTab id={id} />
          </TabsContent>
          <TabsContent value="essays" className="pt-6">
            <EssaysTab id={id} />
          </TabsContent>
          <TabsContent value="attendance" className="pt-6">
            <AttendanceTab id={id} />
          </TabsContent>
          <TabsContent value="ranking" className="pt-6">
            <RankingTab id={id} />
          </TabsContent>
          <TabsContent value="chat" className="pt-6">
            <ChatTab id={id} />
          </TabsContent>
          <TabsContent value="settings" className="pt-6">
            <SettingsTab id={id} />
          </TabsContent>
        </Tabs>
      </div>
    </TeacherLayout>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="p-4 rounded-xl bg-white/[0.03] border border-white/10">
      <div className="text-[11px] uppercase tracking-widest text-white/40">{label}</div>
      <div className="text-2xl font-bold mt-1 tabular-nums">{value}</div>
    </div>
  );
}

function OverviewTab({
  id,
  inviteUrl,
  data,
}: {
  id: string;
  inviteUrl: string;
  data: Awaited<ReturnType<typeof getClassOverview>>;
}) {
  const qc = useQueryClient();
  const regen = useServerFn(regenerateInviteCode);
  const cls = data.class;
  const s = data.stats;

  const regenM = useMutation({
    mutationFn: () => regen({ data: { class_id: id } }),
    onSuccess: () => {
      toast.success("Novo código gerado");
      qc.invalidateQueries({ queryKey: ["class-overview", id] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Stat label="Alunos" value={s.students} />
        <Stat label="Simulados" value={s.exams} />
        <Stat label="Temas de redação" value={s.essay_prompts} />
        <Stat label="Frequência" value={s.attendance_rate === null ? "—" : `${s.attendance_rate}%`} />
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <div className="p-5 rounded-xl bg-white/[0.03] border border-white/10 space-y-3">
          <div className="text-xs text-white/40 uppercase tracking-widest">Código de convite</div>
          <div className="font-mono text-3xl tracking-[0.3em] font-bold">{cls.invite_code}</div>
          <div className="text-[11px] text-white/40 font-mono break-all">{inviteUrl}</div>
          <div className="flex flex-wrap gap-2 pt-1">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                navigator.clipboard.writeText(cls.invite_code);
                toast.success("Código copiado");
              }}
            >
              <Copy className="w-4 h-4 mr-2" /> Código
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                navigator.clipboard.writeText(inviteUrl);
                toast.success("Link copiado");
              }}
            >
              <Link2 className="w-4 h-4 mr-2" /> Link
            </Button>
            <Button size="sm" variant="ghost" onClick={() => regenM.mutate()} disabled={regenM.isPending}>
              <RefreshCw className="w-4 h-4 mr-2" /> Regenerar
            </Button>
          </div>
        </div>

        <div className="p-5 rounded-xl bg-white/[0.03] border border-white/10 flex flex-col items-center justify-center gap-3">
          <div className="text-xs text-white/40 uppercase tracking-widest self-start">
            QR Code da turma
          </div>
          <ClassQrCode value={inviteUrl} size={180} />
        </div>
      </div>

      {cls.description ? (
        <div className="p-5 rounded-xl bg-white/[0.03] border border-white/10">
          <div className="text-xs text-white/40 uppercase tracking-widest mb-2">Descrição</div>
          <p className="text-sm text-white/70 whitespace-pre-wrap">{cls.description}</p>
        </div>
      ) : null}

      <div className="p-5 rounded-xl bg-white/[0.03] border border-white/10 text-sm space-y-1">
        <div>
          <span className="text-white/40">Curso vinculado: </span>
          {cls.course_title ?? "— nenhum"}
        </div>
        <div>
          <span className="text-white/40">Plano vinculado: </span>
          {cls.plan_slug ?? "— nenhum"}
        </div>
        <div>
          <span className="text-white/40">Limite de alunos: </span>
          {cls.max_students ?? "sem limite"}
        </div>
        <div>
          <span className="text-white/40">Mensagens no chat: </span>
          {s.messages}
        </div>
      </div>
    </div>
  );
}

function StudentsTab({ id }: { id: string }) {
  const qc = useQueryClient();
  const fetchStudents = useServerFn(listClassStudents);
  const addFn = useServerFn(addStudentByEmail);
  const removeFn = useServerFn(removeMember);
  const [q, setQ] = useState("");
  const [email, setEmail] = useState("");
  const [toRemove, setToRemove] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["class-students", id],
    queryFn: () => fetchStudents({ data: { class_id: id } }),
  });

  const addM = useMutation({
    mutationFn: () => addFn({ data: { class_id: id, email: email.trim() } }),
    onSuccess: () => {
      toast.success("Aluno adicionado");
      setEmail("");
      qc.invalidateQueries({ queryKey: ["class-students", id] });
      qc.invalidateQueries({ queryKey: ["class-overview", id] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const removeM = useMutation({
    mutationFn: (user_id: string) => removeFn({ data: { class_id: id, user_id } }),
    onSuccess: () => {
      toast.success("Aluno removido");
      setToRemove(null);
      qc.invalidateQueries({ queryKey: ["class-students", id] });
      qc.invalidateQueries({ queryKey: ["class-overview", id] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const students = (data?.members ?? []).filter((m) => m.role === "student");
  const staff = (data?.members ?? []).filter((m) => m.role !== "student");
  const filtered = students.filter((s) =>
    `${s.display_name ?? ""} ${s.email ?? ""}`.toLowerCase().includes(q.toLowerCase()),
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-white/30" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Pesquisar aluno…"
            className="pl-9 h-9"
          />
        </div>
        <div className="flex gap-2">
          <Input
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="email@aluno.com"
            className="h-9 w-56"
          />
          <Button
            size="sm"
            className="h-9"
            onClick={() => addM.mutate()}
            disabled={!email.trim() || addM.isPending}
          >
            <UserPlus className="w-4 h-4 mr-2" /> Adicionar
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="text-white/40 text-sm">Carregando…</div>
      ) : !filtered.length ? (
        <div className="p-6 rounded-xl border border-white/10 bg-white/[0.02] text-sm text-white/50 text-center">
          Nenhum aluno encontrado. Compartilhe o código, o link ou adicione por e-mail.
        </div>
      ) : (
        <div className="rounded-xl border border-white/10 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-white/[0.03] text-white/50 text-xs uppercase tracking-widest">
              <tr>
                <th className="text-left px-4 py-2">Aluno</th>
                <th className="text-left px-4 py-2">Entrada</th>
                <th className="text-left px-4 py-2">Desde</th>
                <th className="w-10" />
              </tr>
            </thead>
            <tbody>
              {filtered.map((s) => (
                <tr key={s.id} className="border-t border-white/5">
                  <td className="px-4 py-2">
                    <div className="font-medium">
                      {s.display_name ?? s.email ?? s.user_id.slice(0, 8)}
                    </div>
                    {s.email ? <div className="text-xs text-white/40">{s.email}</div> : null}
                  </td>
                  <td className="px-4 py-2 text-white/60 capitalize">{s.joined_via}</td>
                  <td className="px-4 py-2 text-white/60">
                    {new Date(s.joined_at).toLocaleDateString("pt-BR")}
                  </td>
                  <td className="px-4 py-2 text-right">
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label="Remover aluno"
                      onClick={() => setToRemove(s.user_id)}
                    >
                      <UserMinus className="w-4 h-4" />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {staff.length ? (
        <div>
          <h3 className="font-display font-bold mb-2 flex items-center gap-2">
            <Users className="w-4 h-4" /> Equipe
          </h3>
          <ul className="text-sm space-y-1 text-white/70">
            {staff.map((s) => (
              <li key={s.id}>
                {s.display_name ?? s.email ?? s.user_id.slice(0, 8)} —{" "}
                <span className="text-white/40">{s.role}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <AlertDialog open={!!toRemove} onOpenChange={(o) => !o && setToRemove(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remover aluno da turma?</AlertDialogTitle>
            <AlertDialogDescription>
              O aluno perde o acesso ao conteúdo desta turma. Ele pode entrar novamente com o
              código de convite.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                if (toRemove) removeM.mutate(toRemove);
              }}
            >
              Remover
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function ExamsTab({ id }: { id: string }) {
  const qc = useQueryClient();
  const fetchExams = useServerFn(listClassExams);
  const createFn = useServerFn(createClassExam);
  const linkFn = useServerFn(setExamClass);
  const [title, setTitle] = useState("");
  const [linkId, setLinkId] = useState("none");

  const { data, isLoading } = useQuery({
    queryKey: ["class-exams", id],
    queryFn: () => fetchExams({ data: { class_id: id } }),
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["class-exams", id] });
    qc.invalidateQueries({ queryKey: ["class-overview", id] });
  };

  const createM = useMutation({
    mutationFn: () => createFn({ data: { class_id: id, title: title.trim(), duration_minutes: 60 } }),
    onSuccess: () => {
      toast.success("Simulado criado");
      setTitle("");
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const linkM = useMutation({
    mutationFn: (exam_id: string) => linkFn({ data: { exam_id, class_id: id } }),
    onSuccess: () => {
      toast.success("Simulado vinculado");
      setLinkId("none");
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const unlinkM = useMutation({
    mutationFn: (exam_id: string) => linkFn({ data: { exam_id, class_id: null } }),
    onSuccess: () => {
      toast.success("Simulado desvinculado");
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        <Input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Título do novo simulado"
          className="h-9 flex-1 min-w-[220px]"
        />
        <Button
          size="sm"
          className="h-9"
          onClick={() => createM.mutate()}
          disabled={title.trim().length < 3 || createM.isPending}
        >
          Criar simulado
        </Button>
        <Select value={linkId} onValueChange={setLinkId}>
          <SelectTrigger className="h-9 w-64">
            <SelectValue placeholder="Vincular existente" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">Vincular simulado existente…</SelectItem>
            {(data?.available ?? []).map((e) => (
              <SelectItem key={e.id} value={e.id}>
                {e.title}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button
          size="sm"
          variant="secondary"
          className="h-9"
          onClick={() => linkM.mutate(linkId)}
          disabled={linkId === "none" || linkM.isPending}
        >
          Vincular
        </Button>
      </div>

      {isLoading ? (
        <div className="text-white/40 text-sm">Carregando…</div>
      ) : !(data?.exams ?? []).length ? (
        <div className="p-6 rounded-xl border border-white/10 bg-white/[0.02] text-sm text-white/50 text-center">
          Nenhum simulado nesta turma ainda.
        </div>
      ) : (
        <div className="rounded-xl border border-white/10 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-white/[0.03] text-white/50 text-xs uppercase tracking-widest">
              <tr>
                <th className="text-left px-4 py-2">Simulado</th>
                <th className="text-left px-4 py-2">Status</th>
                <th className="text-left px-4 py-2">Duração</th>
                <th className="text-right px-4 py-2">Ações</th>
              </tr>
            </thead>
            <tbody>
              {(data?.exams ?? []).map((e) => (
                <tr key={e.id} className="border-t border-white/5">
                  <td className="px-4 py-2 font-medium">{e.title}</td>
                  <td className="px-4 py-2 text-white/60 capitalize">{e.status}</td>
                  <td className="px-4 py-2 text-white/60">{e.duration_minutes ?? "—"} min</td>
                  <td className="px-4 py-2 text-right space-x-2">
                    <Button asChild size="sm" variant="secondary">
                      <Link to="/dashboard-professor/simulados/$id" params={{ id: e.id }}>
                        Editar / corrigir
                      </Link>
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => unlinkM.mutate(e.id)}>
                      Desvincular
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function EssaysTab({ id }: { id: string }) {
  const qc = useQueryClient();
  const fetchEssays = useServerFn(listClassEssays);
  const createFn = useServerFn(createClassEssayPrompt);
  const [title, setTitle] = useState("");
  const [theme, setTheme] = useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["class-essays", id],
    queryFn: () => fetchEssays({ data: { class_id: id } }),
  });

  const createM = useMutation({
    mutationFn: () =>
      createFn({ data: { class_id: id, title: title.trim(), theme: theme.trim() } }),
    onSuccess: () => {
      toast.success("Tema publicado para a turma");
      setTitle("");
      setTheme("");
      qc.invalidateQueries({ queryKey: ["class-essays", id] });
      qc.invalidateQueries({ queryKey: ["class-overview", id] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="space-y-6">
      <div className="p-5 rounded-xl bg-white/[0.03] border border-white/10 space-y-3">
        <div className="text-xs text-white/40 uppercase tracking-widest">Novo tema de redação</div>
        <Input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Título do tema"
          className="h-9"
        />
        <Textarea
          value={theme}
          onChange={(e) => setTheme(e.target.value)}
          rows={3}
          placeholder="Proposta / recorte temático"
        />
        <Button
          size="sm"
          onClick={() => createM.mutate()}
          disabled={title.trim().length < 3 || theme.trim().length < 3 || createM.isPending}
        >
          Publicar tema
        </Button>
      </div>

      {isLoading ? (
        <div className="text-white/40 text-sm">Carregando…</div>
      ) : !(data?.prompts ?? []).length ? (
        <div className="p-6 rounded-xl border border-white/10 bg-white/[0.02] text-sm text-white/50 text-center">
          Nenhum tema de redação nesta turma.
        </div>
      ) : (
        <div className="space-y-4">
          {(data?.prompts ?? []).map((p) => {
            const subs = (data?.submissions ?? []).filter((s) => s.prompt_id === p.id);
            return (
              <div key={p.id} className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-semibold truncate">{p.title}</div>
                    <div className="text-xs text-white/50 truncate">{p.theme}</div>
                  </div>
                  <Badge variant="secondary">{subs.length} envio{subs.length === 1 ? "" : "s"}</Badge>
                </div>
                {subs.length ? (
                  <ul className="mt-3 space-y-1 text-sm">
                    {subs.map((s) => (
                      <li
                        key={s.id}
                        className="flex items-center justify-between gap-3 border-t border-white/5 pt-2"
                      >
                        <span className="truncate">
                          {s.student_name ?? s.student_id.slice(0, 8)}
                        </span>
                        <span className="text-white/50 tabular-nums">
                          {s.total_score !== null ? `${s.total_score} pts` : "sem nota"}
                        </span>
                        <Button asChild size="sm" variant="secondary">
                          <Link to="/dashboard-professor/redacoes/$id" params={{ id: s.id }}>
                            Corrigir
                          </Link>
                        </Button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="text-xs text-white/40 mt-2">Nenhum envio ainda.</div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function AttendanceTab({ id }: { id: string }) {
  const qc = useQueryClient();
  const [date, setDate] = useState(todayISO());
  const fetchStudents = useServerFn(listClassStudents);
  const fetchAtt = useServerFn(listClassAttendance);
  const setFn = useServerFn(setAttendance);

  const { data: studentsData } = useQuery({
    queryKey: ["class-students", id],
    queryFn: () => fetchStudents({ data: { class_id: id } }),
  });
  const { data: att, isLoading } = useQuery({
    queryKey: ["class-attendance", id, date],
    queryFn: () => fetchAtt({ data: { class_id: id, session_date: date } }),
  });

  const mark = useMutation({
    mutationFn: (p: { user_id: string; status: "presente" | "falta" | "atraso" | "justificada" }) =>
      setFn({ data: { class_id: id, session_date: date, ...p } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["class-attendance", id, date] });
      qc.invalidateQueries({ queryKey: ["class-overview", id] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const dayMap = useMemo(
    () => new Map((att?.day ?? []).map((d) => [d.user_id, d.status])),
    [att],
  );
  const totalMap = useMemo(
    () => new Map((att?.totals ?? []).map((t) => [t.user_id, t])),
    [att],
  );
  const students = (studentsData?.members ?? []).filter((m) => m.role === "student");

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Label className="text-white/60">Data da aula</Label>
        <Input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="h-9 w-44"
        />
      </div>

      {isLoading ? (
        <div className="text-white/40 text-sm">Carregando…</div>
      ) : !students.length ? (
        <div className="p-6 rounded-xl border border-white/10 bg-white/[0.02] text-sm text-white/50 text-center">
          Adicione alunos à turma para registrar frequência.
        </div>
      ) : (
        <div className="rounded-xl border border-white/10 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-white/[0.03] text-white/50 text-xs uppercase tracking-widest">
              <tr>
                <th className="text-left px-4 py-2">Aluno</th>
                <th className="text-left px-4 py-2">Presenças</th>
                <th className="text-left px-4 py-2">Faltas</th>
                <th className="text-right px-4 py-2">Registro do dia</th>
              </tr>
            </thead>
            <tbody>
              {students.map((s) => {
                const t = totalMap.get(s.user_id);
                const cur = dayMap.get(s.user_id) ?? "";
                return (
                  <tr key={s.user_id} className="border-t border-white/5">
                    <td className="px-4 py-2">{s.display_name ?? s.email ?? s.user_id.slice(0, 8)}</td>
                    <td className="px-4 py-2 tabular-nums text-emerald-300">{t?.present ?? 0}</td>
                    <td className="px-4 py-2 tabular-nums text-red-300">{t?.absent ?? 0}</td>
                    <td className="px-4 py-2 text-right">
                      <Select
                        value={cur || "none"}
                        onValueChange={(v) =>
                          mark.mutate({
                            user_id: s.user_id,
                            status: v as "presente" | "falta" | "atraso" | "justificada",
                          })
                        }
                      >
                        <SelectTrigger className="h-8 w-40 ml-auto">
                          <SelectValue placeholder="Registrar" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none" disabled>
                            Registrar…
                          </SelectItem>
                          <SelectItem value="presente">Presente</SelectItem>
                          <SelectItem value="atraso">Atraso</SelectItem>
                          <SelectItem value="falta">Falta</SelectItem>
                          <SelectItem value="justificada">Falta justificada</SelectItem>
                        </SelectContent>
                      </Select>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function RankingTab({ id }: { id: string }) {
  const fetchRanking = useServerFn(getClassRanking);
  const { data, isLoading } = useQuery({
    queryKey: ["class-ranking", id],
    queryFn: () => fetchRanking({ data: { class_id: id } }),
  });

  if (isLoading) return <div className="text-white/40 text-sm">Carregando…</div>;
  if (!(data?.ranking ?? []).length) {
    return (
      <div className="p-6 rounded-xl border border-white/10 bg-white/[0.02] text-sm text-white/50 text-center">
        Sem alunos para ranquear ainda.
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-white/10 overflow-hidden">
      <table className="w-full text-sm">
        <thead className="bg-white/[0.03] text-white/50 text-xs uppercase tracking-widest">
          <tr>
            <th className="text-left px-4 py-2 w-12">#</th>
            <th className="text-left px-4 py-2">Aluno</th>
            <th className="text-left px-4 py-2">XP</th>
            <th className="text-left px-4 py-2">Nível</th>
            <th className="text-left px-4 py-2">Sequência</th>
            <th className="text-left px-4 py-2">Média redação</th>
          </tr>
        </thead>
        <tbody>
          {(data?.ranking ?? []).map((r, i) => (
            <tr key={r.user_id} className="border-t border-white/5">
              <td className="px-4 py-2 font-bold text-white/50">{i + 1}</td>
              <td className="px-4 py-2">{r.display_name ?? r.user_id.slice(0, 8)}</td>
              <td className="px-4 py-2 tabular-nums">{r.xp_total}</td>
              <td className="px-4 py-2 tabular-nums">{r.level}</td>
              <td className="px-4 py-2 tabular-nums">🔥 {r.streak_days} dias</td>
              <td className="px-4 py-2 tabular-nums">{r.essay_avg ?? "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ChatTab({ id }: { id: string }) {
  const qc = useQueryClient();
  const fetchMsgs = useServerFn(listClassMessages);
  const sendFn = useServerFn(sendClassMessage);
  const delFn = useServerFn(deleteClassMessage);
  const [body, setBody] = useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["class-messages", id],
    queryFn: () => fetchMsgs({ data: { class_id: id } }),
    refetchInterval: 15000,
  });

  const sendM = useMutation({
    mutationFn: () => sendFn({ data: { class_id: id, body: body.trim() } }),
    onSuccess: () => {
      setBody("");
      qc.invalidateQueries({ queryKey: ["class-messages", id] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const delM = useMutation({
    mutationFn: (message_id: string) => delFn({ data: { message_id } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["class-messages", id] }),
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4 h-[420px] overflow-y-auto space-y-3">
        {isLoading ? (
          <div className="text-white/40 text-sm">Carregando…</div>
        ) : !(data?.messages ?? []).length ? (
          <div className="text-white/40 text-sm text-center py-10">
            Nenhuma mensagem ainda. Comece a conversa com a turma.
          </div>
        ) : (
          (data?.messages ?? []).map((m) => {
            const mine = m.user_id === data?.me;
            return (
              <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                <div
                  className={`max-w-[75%] rounded-xl px-3 py-2 text-sm ${
                    mine ? "bg-emerald-500/15 border border-emerald-500/25" : "bg-white/[0.05] border border-white/10"
                  }`}
                >
                  <div className="text-[11px] text-white/40 mb-0.5 flex items-center gap-2">
                    {m.display_name ?? m.user_id.slice(0, 8)} ·{" "}
                    {new Date(m.created_at).toLocaleString("pt-BR")}
                    <button
                      onClick={() => delM.mutate(m.id)}
                      className="opacity-50 hover:opacity-100"
                      aria-label="Excluir mensagem"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                  <div className="whitespace-pre-wrap">{m.body}</div>
                </div>
              </div>
            );
          })
        )}
      </div>
      <div className="flex gap-2">
        <Input
          value={body}
          onChange={(e) => setBody(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && body.trim()) sendM.mutate();
          }}
          placeholder="Escreva uma mensagem para a turma…"
        />
        <Button onClick={() => sendM.mutate()} disabled={!body.trim() || sendM.isPending}>
          <Send className="w-4 h-4" />
        </Button>
      </div>
    </div>
  );
}

function SettingsTab({ id }: { id: string }) {
  const qc = useQueryClient();
  const fetchDetail = useServerFn(getClassDetail);
  const updateFn = useServerFn(updateClass);
  const archiveFn = useServerFn(setClassArchived);

  const { data } = useQuery({
    queryKey: ["class-detail", id],
    queryFn: () => fetchDetail({ data: { class_id: id } }),
  });

  const [form, setForm] = useState<{
    name: string;
    subject: string;
    description: string;
    plan_slug: string;
    max_students: string;
    is_open: boolean;
  } | null>(null);

  const cls = data?.class;
  const current = form ?? {
    name: cls?.name ?? "",
    subject: cls?.subject ?? "",
    description: cls?.description ?? "",
    plan_slug: cls?.plan_slug ?? "",
    max_students: cls?.max_students ? String(cls.max_students) : "",
    is_open: (cls as { is_open?: boolean } | undefined)?.is_open ?? false,
  };

  const parsedMaxStudents = parseMaxStudentsInput(current.max_students);

  const saveM = useMutation({
    mutationFn: () => {
      if (parsedMaxStudents === undefined) {
        throw new Error("O limite de alunos deve ser um número inteiro positivo.");
      }
      return updateFn({
        data: {
          class_id: id,
          name: current.name.trim(),
          subject: current.subject.trim() || null,
          description: current.description.trim() || null,
          plan_slug: current.plan_slug.trim() ? current.plan_slug.trim().toLowerCase() : null,
          max_students: parsedMaxStudents,
          is_open: current.is_open,
        },
      });
    },
    onSuccess: () => {
      toast.success("Informações salvas");
      qc.invalidateQueries({ queryKey: ["class-detail", id] });
      qc.invalidateQueries({ queryKey: ["class-overview", id] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const archiveM = useMutation({
    mutationFn: (archived: boolean) => archiveFn({ data: { class_id: id, archived } }),
    onSuccess: () => {
      toast.success("Status atualizado");
      qc.invalidateQueries({ queryKey: ["class-overview", id] });
      qc.invalidateQueries({ queryKey: ["class-detail", id] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (!cls) return <div className="text-white/40 text-sm">Carregando…</div>;

  const set = (patch: Partial<typeof current>) => setForm({ ...current, ...patch });

  return (
    <div className="max-w-xl space-y-4">
      <div>
        <Label>Nome da turma</Label>
        <Input value={current.name} onChange={(e) => set({ name: e.target.value })} />
      </div>
      <div>
        <Label>Matéria / Área</Label>
        <Input value={current.subject} onChange={(e) => set({ subject: e.target.value })} />
      </div>
      <div>
        <Label>Descrição</Label>
        <Textarea
          rows={3}
          value={current.description}
          onChange={(e) => set({ description: e.target.value })}
        />
      </div>
      <div>
        <Label>Plano vinculado</Label>
        <Input value={current.plan_slug} onChange={(e) => set({ plan_slug: e.target.value })} />
      </div>
      <div>
        <Label htmlFor="class-max-students-edit">Limite de alunos</Label>
        <Input
          id="class-max-students-edit"
          type="number"
          min={1}
          max={10000}
          step={1}
          inputMode="numeric"
          value={current.max_students}
          onChange={(e) => set({ max_students: e.target.value })}
          placeholder="Vazio = sem limite"
        />
      </div>
      <div className="flex items-center justify-between gap-3">
        <Label htmlFor="class-is-open-edit">Turma aberta: qualquer aluno pode entrar sem código</Label>
        <Switch id="class-is-open-edit" checked={current.is_open} onCheckedChange={(v) => set({ is_open: v })} />
      </div>
      <div className="flex flex-wrap gap-2 pt-2">
        <Button
          onClick={() => saveM.mutate()}
          disabled={saveM.isPending || current.name.trim().length < 2 || parsedMaxStudents === undefined}
        >
          {saveM.isPending ? "Salvando…" : "Salvar alterações"}
        </Button>
        <Button variant="secondary" onClick={() => archiveM.mutate(true)}>
          Arquivar turma
        </Button>
        <Button variant="ghost" onClick={() => archiveM.mutate(false)}>
          Reativar turma
        </Button>
      </div>
    </div>
  );
}
