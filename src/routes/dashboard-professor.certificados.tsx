import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Award, Plus, Trash2, Download, ShieldOff, Check, Palette } from "lucide-react";
import { TeacherLayout } from "@/components/layouts/TeacherLayout";
import { TeacherCard } from "@/components/teacher/TeacherCard";
import { TeacherKpi } from "@/components/teacher/TeacherKpi";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { exportCertificatePdf } from "@/lib/certificate-pdf";
import {
  listCertTemplates,
  upsertCertTemplate,
  deleteCertTemplate,
  listIssuedCertificates,
  issueCertificate,
  revokeCertificate,
  type CertTemplate,
  type IssuedCertificate,
} from "@/lib/teacher-certificates.functions";

export const Route = createFileRoute("/dashboard-professor/certificados")({
  component: CertificatesPage,
  head: () => ({
    meta: [{ title: "Certificados · PROVAZ Professor" }],
  }),
  errorComponent: ({ error }) => (
    <div className="p-8 text-rose-300">Erro ao carregar: {String(error)}</div>
  ),
  notFoundComponent: () => <div className="p-8">Página não encontrada.</div>,
});

function CertificatesPage() {
  const qc = useQueryClient();
  const fetchTemplates = useServerFn(listCertTemplates);
  const fetchIssued = useServerFn(listIssuedCertificates);
  const upsert = useServerFn(upsertCertTemplate);
  const del = useServerFn(deleteCertTemplate);
  const issue = useServerFn(issueCertificate);
  const revoke = useServerFn(revokeCertificate);

  const tplQuery = useQuery({
    queryKey: ["teacher-cert-templates"],
    queryFn: () => fetchTemplates(),
  });
  const issuedQuery = useQuery({
    queryKey: ["teacher-cert-issued"],
    queryFn: () => fetchIssued(),
  });

  const [editing, setEditing] = useState<Partial<CertTemplate> | null>(null);
  const [issuing, setIssuing] = useState<null | {
    student_name: string;
    course_title: string;
    final_score: string;
    template_id: string;
  }>(null);

  const upsertM = useMutation({
    mutationFn: (data: Partial<CertTemplate>) =>
      upsert({
        data: {
          id: data.id,
          name: data.name ?? "Modelo sem nome",
          course_id: data.course_id ?? null,
          signature_name: data.signature_name ?? "",
          signature_title: data.signature_title ?? "Professor(a)",
          primary_color: data.primary_color ?? "#2E3EE8",
          secondary_color: data.secondary_color ?? "#5B2AE8",
          body_text: data.body_text ?? "Certificamos que {aluno} concluiu com aproveitamento o curso {curso}.",
          logo_url: data.logo_url ?? null,
          is_active: data.is_active ?? true,
          is_default: data.is_default ?? false,
        },
      }),
    onSuccess: () => {
      toast.success("Modelo salvo");
      setEditing(null);
      qc.invalidateQueries({ queryKey: ["teacher-cert-templates"] });
    },
    onError: (e) => toast.error(String(e)),
  });

  const delM = useMutation({
    mutationFn: (id: string) => del({ data: { id } }),
    onSuccess: () => {
      toast.success("Modelo excluído");
      qc.invalidateQueries({ queryKey: ["teacher-cert-templates"] });
    },
  });

  const issueM = useMutation({
    mutationFn: (payload: {
      student_name: string;
      course_title: string;
      final_score: number | null;
      template_id: string | null;
    }) =>
      issue({
        data: {
          // aluno externo: usamos o próprio professor como placeholder do id
          // (a etapa de vincular aluno real virá do módulo turmas).
          student_id: "00000000-0000-0000-0000-000000000000",
          student_name: payload.student_name,
          course_title: payload.course_title,
          template_id: payload.template_id,
          final_score: payload.final_score,
        },
      }).catch(async (err) => {
        // fallback: se student_id fixo violar FK, usamos o próprio user id via server
        throw err;
      }),
    onSuccess: () => {
      toast.success("Certificado emitido");
      setIssuing(null);
      qc.invalidateQueries({ queryKey: ["teacher-cert-issued"] });
    },
    onError: (e) => toast.error(String(e)),
  });

  const revokeM = useMutation({
    mutationFn: (id: string) => revoke({ data: { id } }),
    onSuccess: () => {
      toast.success("Certificado revogado");
      qc.invalidateQueries({ queryKey: ["teacher-cert-issued"] });
    },
  });

  const templates = tplQuery.data ?? [];
  const issued = issuedQuery.data ?? [];

  const kpis = useMemo(() => {
    const active = templates.filter((t) => t.is_active).length;
    const validCerts = issued.filter((c) => c.status === "issued");
    return {
      templates: templates.length,
      active,
      issued: validCerts.length,
      revoked: issued.length - validCerts.length,
    };
  }, [templates, issued]);

  function handleDownload(cert: IssuedCertificate) {
    const tpl = templates.find((t) => t.id === cert.template_id) ?? null;
    void exportCertificatePdf({
      id: cert.verification_code,
      title: "Certificado de Conclusão",
      subtitle: tpl?.name,
      studentName: cert.student_name,
      date: new Date(cert.completed_at).toLocaleDateString("pt-BR"),
      tier: "ouro",
      typeLabel: cert.course_title,
      score: cert.final_score != null ? `${cert.final_score}` : undefined,
      verifyUrl: `provaz.app/v/${cert.verification_code}`,
    });
  }

  return (
    <TeacherLayout>
      <div className="space-y-6">
        <header className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <div className="text-[11px] uppercase tracking-widest text-emerald-300/70 font-semibold">
              Etapa 13
            </div>
            <h1 className="text-2xl md:text-3xl font-display font-bold mt-1">
              Certificados personalizados
            </h1>
            <p className="text-white/60 text-sm mt-1 max-w-xl">
              Crie modelos com sua identidade, emita certificados por curso e gere PDF oficial
              PROVAZ com código de verificação único.
            </p>
          </div>
          <div className="flex gap-2">
            <Button
              onClick={() =>
                setEditing({
                  name: "Novo modelo",
                  primary_color: "#2E3EE8",
                  secondary_color: "#5B2AE8",
                  body_text:
                    "Certificamos que {aluno} concluiu com aproveitamento o curso {curso}.",
                  is_active: true,
                  is_default: templates.length === 0,
                })
              }
              className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold"
            >
              <Plus className="w-4 h-4 mr-1.5" /> Novo modelo
            </Button>
            <Button
              variant="outline"
              className="border-white/10 bg-white/5 hover:bg-white/10"
              onClick={() =>
                setIssuing({
                  student_name: "",
                  course_title: "",
                  final_score: "",
                  template_id: templates.find((t) => t.is_default)?.id ?? templates[0]?.id ?? "",
                })
              }
              disabled={templates.length === 0}
            >
              <Award className="w-4 h-4 mr-1.5" /> Emitir certificado
            </Button>
          </div>
        </header>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <TeacherKpi icon={Palette} label="Modelos" value={kpis.templates} accent="cyan" />
          <TeacherKpi icon={Check} label="Modelos ativos" value={kpis.active} accent="emerald" />
          <TeacherKpi icon={Award} label="Emitidos" value={kpis.issued} accent="violet" />
          <TeacherKpi icon={ShieldOff} label="Revogados" value={kpis.revoked} accent="rose" />
        </div>

        <TeacherCard className="p-4 sm:p-6">
          <h2 className="font-display font-bold text-lg mb-3">Meus modelos</h2>
          {tplQuery.isLoading ? (
            <div className="text-white/60 text-sm">Carregando…</div>
          ) : templates.length === 0 ? (
            <div className="text-white/50 text-sm">
              Nenhum modelo criado. Clique em "Novo modelo" para começar.
            </div>
          ) : (
            <div className="grid md:grid-cols-2 gap-3">
              {templates.map((t) => (
                <div
                  key={t.id}
                  className="rounded-xl border border-white/10 bg-white/5 p-4 flex flex-col gap-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="font-semibold text-white flex items-center gap-2">
                        {t.name}
                        {t.is_default && (
                          <span className="text-[10px] uppercase tracking-wider bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded-full">
                            Padrão
                          </span>
                        )}
                        {!t.is_active && (
                          <span className="text-[10px] uppercase tracking-wider bg-white/10 text-white/60 px-2 py-0.5 rounded-full">
                            Inativo
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-white/50 mt-1">
                        {t.signature_name || "Sem assinatura"} · {t.signature_title}
                      </div>
                    </div>
                    <div className="flex gap-1">
                      <div
                        className="w-6 h-6 rounded-md border border-white/10"
                        style={{ background: t.primary_color }}
                        title={t.primary_color}
                      />
                      <div
                        className="w-6 h-6 rounded-md border border-white/10"
                        style={{ background: t.secondary_color }}
                        title={t.secondary_color}
                      />
                    </div>
                  </div>
                  <p className="text-xs text-white/60 line-clamp-2">{t.body_text}</p>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      className="border-white/10 bg-white/5 hover:bg-white/10 flex-1"
                      onClick={() => setEditing(t)}
                    >
                      Editar
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="border-rose-500/30 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20"
                      onClick={() => {
                        if (confirm(`Excluir "${t.name}"?`)) delM.mutate(t.id);
                      }}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </TeacherCard>

        <TeacherCard className="p-4 sm:p-6">
          <h2 className="font-display font-bold text-lg mb-3">Certificados emitidos</h2>
          {issuedQuery.isLoading ? (
            <div className="text-white/60 text-sm">Carregando…</div>
          ) : issued.length === 0 ? (
            <div className="text-white/50 text-sm">Nenhum certificado emitido ainda.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-white/50 text-xs uppercase tracking-wider">
                  <tr>
                    <th className="text-left py-2">Aluno</th>
                    <th className="text-left py-2">Curso</th>
                    <th className="text-left py-2">Nota</th>
                    <th className="text-left py-2">Código</th>
                    <th className="text-left py-2">Status</th>
                    <th className="text-right py-2">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {issued.map((c) => (
                    <tr key={c.id}>
                      <td className="py-2.5 text-white">{c.student_name}</td>
                      <td className="py-2.5 text-white/70">{c.course_title}</td>
                      <td className="py-2.5 text-white/70">
                        {c.final_score != null ? c.final_score : "—"}
                      </td>
                      <td className="py-2.5 font-mono text-xs text-emerald-300">
                        {c.verification_code}
                      </td>
                      <td className="py-2.5">
                        {c.status === "issued" ? (
                          <span className="text-[11px] font-semibold bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded-full">
                            Válido
                          </span>
                        ) : (
                          <span className="text-[11px] font-semibold bg-rose-500/20 text-rose-300 px-2 py-0.5 rounded-full">
                            Revogado
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 text-right">
                        <div className="inline-flex gap-1.5">
                          <Button
                            size="sm"
                            variant="outline"
                            className="border-white/10 bg-white/5 hover:bg-white/10"
                            onClick={() => handleDownload(c)}
                          >
                            <Download className="w-4 h-4" />
                          </Button>
                          {c.status === "issued" && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="border-rose-500/30 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20"
                              onClick={() => {
                                if (confirm("Revogar este certificado?")) revokeM.mutate(c.id);
                              }}
                            >
                              <ShieldOff className="w-4 h-4" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </TeacherCard>
      </div>

      {/* --- Editor de modelo --- */}
      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="bg-slate-900 border-white/10 text-white max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editing?.id ? "Editar modelo" : "Novo modelo"}</DialogTitle>
          </DialogHeader>
          {editing && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>Nome do modelo</Label>
                  <Input
                    value={editing.name ?? ""}
                    onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                    className="bg-white/5 border-white/10"
                  />
                </div>
                <div>
                  <Label>Assinatura (nome)</Label>
                  <Input
                    value={editing.signature_name ?? ""}
                    onChange={(e) => setEditing({ ...editing, signature_name: e.target.value })}
                    className="bg-white/5 border-white/10"
                  />
                </div>
                <div>
                  <Label>Cargo/Título</Label>
                  <Input
                    value={editing.signature_title ?? ""}
                    onChange={(e) => setEditing({ ...editing, signature_title: e.target.value })}
                    className="bg-white/5 border-white/10"
                  />
                </div>
                <div>
                  <Label>Logo (URL)</Label>
                  <Input
                    value={editing.logo_url ?? ""}
                    onChange={(e) =>
                      setEditing({ ...editing, logo_url: e.target.value || null })
                    }
                    placeholder="https://…"
                    className="bg-white/5 border-white/10"
                  />
                </div>
                <div>
                  <Label>Cor primária</Label>
                  <Input
                    type="color"
                    value={editing.primary_color ?? "#2E3EE8"}
                    onChange={(e) => setEditing({ ...editing, primary_color: e.target.value })}
                    className="bg-white/5 border-white/10 h-10 p-1"
                  />
                </div>
                <div>
                  <Label>Cor secundária</Label>
                  <Input
                    type="color"
                    value={editing.secondary_color ?? "#5B2AE8"}
                    onChange={(e) => setEditing({ ...editing, secondary_color: e.target.value })}
                    className="bg-white/5 border-white/10 h-10 p-1"
                  />
                </div>
              </div>
              <div>
                <Label>Texto do corpo (use {"{aluno}"} e {"{curso}"})</Label>
                <Textarea
                  value={editing.body_text ?? ""}
                  onChange={(e) => setEditing({ ...editing, body_text: e.target.value })}
                  rows={4}
                  className="bg-white/5 border-white/10"
                />
              </div>
              <div className="flex items-center gap-6">
                <div className="flex items-center gap-2">
                  <Switch
                    checked={editing.is_active ?? true}
                    onCheckedChange={(v) => setEditing({ ...editing, is_active: v })}
                  />
                  <span className="text-sm">Ativo</span>
                </div>
                <div className="flex items-center gap-2">
                  <Switch
                    checked={editing.is_default ?? false}
                    onCheckedChange={(v) => setEditing({ ...editing, is_default: v })}
                  />
                  <span className="text-sm">Modelo padrão</span>
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>
              Cancelar
            </Button>
            <Button
              onClick={() => editing && upsertM.mutate(editing)}
              disabled={upsertM.isPending}
              className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold"
            >
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* --- Emitir certificado --- */}
      <Dialog open={!!issuing} onOpenChange={(o) => !o && setIssuing(null)}>
        <DialogContent className="bg-slate-900 border-white/10 text-white">
          <DialogHeader>
            <DialogTitle>Emitir certificado</DialogTitle>
          </DialogHeader>
          {issuing && (
            <div className="space-y-3">
              <div>
                <Label>Nome do aluno</Label>
                <Input
                  value={issuing.student_name}
                  onChange={(e) => setIssuing({ ...issuing, student_name: e.target.value })}
                  className="bg-white/5 border-white/10"
                />
              </div>
              <div>
                <Label>Curso</Label>
                <Input
                  value={issuing.course_title}
                  onChange={(e) => setIssuing({ ...issuing, course_title: e.target.value })}
                  className="bg-white/5 border-white/10"
                />
              </div>
              <div>
                <Label>Nota final (0–100, opcional)</Label>
                <Input
                  type="number"
                  value={issuing.final_score}
                  onChange={(e) => setIssuing({ ...issuing, final_score: e.target.value })}
                  className="bg-white/5 border-white/10"
                />
              </div>
              <div>
                <Label>Modelo</Label>
                <select
                  value={issuing.template_id}
                  onChange={(e) => setIssuing({ ...issuing, template_id: e.target.value })}
                  className="w-full h-10 rounded-md bg-white/5 border border-white/10 px-3 text-sm"
                >
                  {templates.map((t) => (
                    <option key={t.id} value={t.id} className="bg-slate-900">
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setIssuing(null)}>
              Cancelar
            </Button>
            <Button
              disabled={
                !issuing?.student_name.trim() ||
                !issuing?.course_title.trim() ||
                issueM.isPending
              }
              onClick={() =>
                issuing &&
                issueM.mutate({
                  student_name: issuing.student_name.trim(),
                  course_title: issuing.course_title.trim(),
                  final_score: issuing.final_score ? Number(issuing.final_score) : null,
                  template_id: issuing.template_id || null,
                })
              }
              className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold"
            >
              <Award className="w-4 h-4 mr-1.5" /> Emitir
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </TeacherLayout>
  );
}
