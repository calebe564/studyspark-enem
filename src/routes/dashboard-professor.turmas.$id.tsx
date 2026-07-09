import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { RoleGuard } from "@/components/RoleGuard";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Copy, RefreshCw, UserMinus, Users } from "lucide-react";
import {
  getClassDetail,
  regenerateInviteCode,
  removeMember,
  updateClass,
} from "@/lib/classes.functions";
import { TeacherLayout } from "@/components/layouts/TeacherLayout";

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

function Detail() {
  const { id } = Route.useParams();
  const qc = useQueryClient();
  const fetchDetail = useServerFn(getClassDetail);
  const regen = useServerFn(regenerateInviteCode);
  const remove = useServerFn(removeMember);
  const update = useServerFn(updateClass);

  const { data, isLoading } = useQuery({
    queryKey: ["class-detail", id],
    queryFn: () => fetchDetail({ data: { class_id: id } }),
  });

  const regenM = useMutation({
    mutationFn: () => regen({ data: { class_id: id } }),
    onSuccess: () => {
      toast.success("Novo código gerado");
      qc.invalidateQueries({ queryKey: ["class-detail", id] });
      qc.invalidateQueries({ queryKey: ["my-owned-classes"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const removeM = useMutation({
    mutationFn: (user_id: string) => remove({ data: { class_id: id, user_id } }),
    onSuccess: () => {
      toast.success("Aluno removido");
      qc.invalidateQueries({ queryKey: ["class-detail", id] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const toggleActive = useMutation({
    mutationFn: (is_active: boolean) => update({ data: { class_id: id, is_active } }),
    onSuccess: () => {
      toast.success("Atualizado");
      qc.invalidateQueries({ queryKey: ["class-detail", id] });
      qc.invalidateQueries({ queryKey: ["my-owned-classes"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (isLoading || !data) {
    return (
      <TeacherLayout>
        <div className="p-10 text-white/40">Carregando…</div>
      </TeacherLayout>
    );
  }
  const cls = data.class;
  const students = data.members.filter((m) => m.role === "student");
  const staff = data.members.filter((m) => m.role !== "student");
  const inviteUrl = typeof window !== "undefined" ? `${window.location.origin}/turma/${cls.invite_code}` : "";

  return (
    <main className="min-h-screen bg-[#070A14] text-white">
      <div className="max-w-5xl mx-auto px-6 py-10 space-y-8">
        <Link
          to="/dashboard-professor/turmas"
          className="inline-flex items-center gap-2 text-sm text-white/60 hover:text-white"
        >
          <ArrowLeft className="w-4 h-4" /> Voltar
        </Link>

        <header className="flex items-end justify-between gap-4">
          <div>
            <div className="text-[11px] tracking-[0.25em] text-white/40 font-bold">TURMA</div>
            <h1 className="text-3xl font-display font-bold mt-1">{cls.name}</h1>
            {cls.subject ? <div className="text-sm text-white/50 mt-1">{cls.subject}</div> : null}
            {cls.description ? <p className="text-sm text-white/70 mt-2 max-w-2xl">{cls.description}</p> : null}
          </div>
          <div className="flex items-center gap-2">
            {cls.is_active ? (
              <Badge className="bg-emerald-500/15 text-emerald-300 border-emerald-500/30">Ativa</Badge>
            ) : (
              <Badge variant="secondary">Inativa</Badge>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={() => toggleActive.mutate(!cls.is_active)}
            >
              {cls.is_active ? "Desativar" : "Ativar"}
            </Button>
          </div>
        </header>

        <section className="grid md:grid-cols-2 gap-4">
          <div className="p-5 rounded-xl bg-white/[0.03] border border-white/10 space-y-3">
            <div className="text-xs text-white/40 uppercase tracking-widest">Código de convite</div>
            <div className="font-mono text-3xl tracking-[0.3em] font-bold">{cls.invite_code}</div>
            <div className="text-[11px] text-white/40 font-mono break-all">{inviteUrl}</div>
            <div className="flex gap-2 pt-1">
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  navigator.clipboard.writeText(cls.invite_code);
                  toast.success("Copiado");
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
                <Copy className="w-4 h-4 mr-2" /> Link
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => regenM.mutate()}
                disabled={regenM.isPending}
              >
                <RefreshCw className="w-4 h-4 mr-2" /> Regenerar
              </Button>
            </div>
          </div>

          <div className="p-5 rounded-xl bg-white/[0.03] border border-white/10 space-y-2">
            <div className="text-xs text-white/40 uppercase tracking-widest">Configuração</div>
            <div className="text-sm">
              <span className="text-white/40">Plano vinculado: </span>
              {cls.plan_slug ? (
                <span className="font-mono text-cyan-300">{cls.plan_slug}</span>
              ) : (
                <span className="text-white/40">— nenhum</span>
              )}
            </div>
            <div className="text-sm">
              <span className="text-white/40">Limite de alunos: </span>
              {cls.max_students ?? "sem limite"}
            </div>
            <div className="text-xs text-white/40 pt-2">
              Vincular um plano matricula alunos automaticamente quando comprarem.
            </div>
          </div>
        </section>

        <section>
          <h2 className="font-display font-bold text-lg mb-3 flex items-center gap-2">
            <Users className="w-4 h-4" /> Alunos ({students.length})
          </h2>
          {students.length === 0 ? (
            <div className="p-6 rounded-xl border border-white/10 bg-white/[0.02] text-sm text-white/50 text-center">
              Nenhum aluno ainda. Compartilhe o código ou o link acima.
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
                  {students.map((s) => (
                    <tr key={s.id} className="border-t border-white/5">
                      <td className="px-4 py-2">
                        <div className="font-medium">{s.display_name ?? s.email ?? s.user_id.slice(0, 8)}</div>
                        {s.email ? <div className="text-xs text-white/40">{s.email}</div> : null}
                      </td>
                      <td className="px-4 py-2 text-white/60 capitalize">{s.joined_via}</td>
                      <td className="px-4 py-2 text-white/60">{new Date(s.joined_at).toLocaleDateString("pt-BR")}</td>
                      <td className="px-4 py-2 text-right">
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => {
                            if (confirm("Remover este aluno da turma?")) removeM.mutate(s.user_id);
                          }}
                          aria-label="Remover"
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
        </section>

        {staff.length > 1 ? (
          <section>
            <h2 className="font-display font-bold text-lg mb-3">Equipe</h2>
            <ul className="text-sm space-y-1 text-white/70">
              {staff.map((s) => (
                <li key={s.id}>
                  {s.display_name ?? s.email ?? s.user_id.slice(0, 8)} — <span className="text-white/40">{s.role}</span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </main>
  );
}
