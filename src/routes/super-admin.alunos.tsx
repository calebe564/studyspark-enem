import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useMemo, useState } from "react";
import {
  Users, Plus, Search, Filter, RefreshCw, Edit3, Trash2, Ban, CheckCircle2,
  CreditCard, X, Loader2, AlertTriangle, ChevronLeft, ChevronRight, MoreHorizontal,
} from "lucide-react";
import {
  listStudents, createStudent, updateStudent, deleteStudent,
  setStudentSuspended, changeStudentPlan, type StudentRow,
} from "@/lib/student-management.functions";
import { SaPageHeader, SaCard } from "@/components/super-admin/SuperAdminSection";

export const Route = createFileRoute("/super-admin/alunos")({
  component: AlunosPage,
  head: () => ({ meta: [{ title: "Gestão de Alunos · Norta" }] }),
});

type Filters = {
  search: string;
  plan: string;             // "all" | "none" | plan id
  status: string;           // "any" | "active" | "inactive" | "past_due" | "canceled" | "trialing" | "suspended"
  signupFrom: string;       // yyyy-mm-dd
  signupTo: string;
  lastLoginWithinDays: string;
  inactiveOnly: boolean;
  sortBy: "created_at" | "last_sign_in_at" | "email" | "display_name";
  sortDir: "asc" | "desc";
};
const DEFAULT_FILTERS: Filters = {
  search: "", plan: "all", status: "any",
  signupFrom: "", signupTo: "", lastLoginWithinDays: "",
  inactiveOnly: false, sortBy: "created_at", sortDir: "desc",
};

function fmtDate(iso: string | null) {
  if (!iso) return "—";
  const d = new Date(iso);
  return d.toLocaleDateString("pt-BR") + " " + d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}
function fmtRelative(iso: string | null) {
  if (!iso) return "Nunca";
  const diff = Date.now() - new Date(iso).getTime();
  const d = Math.floor(diff / 86400000);
  if (d <= 0) return "Hoje";
  if (d === 1) return "Ontem";
  if (d < 30) return `há ${d} dias`;
  if (d < 365) return `há ${Math.floor(d / 30)} meses`;
  return `há ${Math.floor(d / 365)} anos`;
}

function AlunosPage() {
  const qc = useQueryClient();
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);
  const [page, setPage] = useState(1);
  const pageSize = 25;
  const [showAdvanced, setShowAdvanced] = useState(false);

  // modais
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<StudentRow | null>(null);
  const [planFor, setPlanFor] = useState<StudentRow | null>(null);
  const [confirmDel, setConfirmDel] = useState<StudentRow | null>(null);

  const fetchFn = useServerFn(listStudents);
  const query = useQuery({
    queryKey: ["admin", "students", filters, page],
    queryFn: () => fetchFn({
      data: {
        search: filters.search || undefined,
        plan: filters.plan === "all" ? undefined : filters.plan,
        status: filters.status === "any" ? undefined : (filters.status as never),
        signupFrom: filters.signupFrom ? new Date(filters.signupFrom).toISOString() : undefined,
        signupTo: filters.signupTo ? new Date(filters.signupTo + "T23:59:59").toISOString() : undefined,
        lastLoginWithinDays: filters.lastLoginWithinDays ? Number(filters.lastLoginWithinDays) : undefined,
        inactiveOnly: filters.inactiveOnly || undefined,
        sortBy: filters.sortBy, sortDir: filters.sortDir,
        page, pageSize,
      },
    }),
  });

  const invalidate = () => qc.invalidateQueries({ queryKey: ["admin", "students"] });

  const suspendMut = useMutation({
    mutationFn: useServerFn(setStudentSuspended),
    onSuccess: invalidate,
  });
  const deleteMut = useMutation({
    mutationFn: useServerFn(deleteStudent),
    onSuccess: () => { invalidate(); setConfirmDel(null); },
  });

  const rows = query.data?.rows ?? [];
  const total = query.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const plans = query.data?.availablePlans ?? [];

  const activeFiltersCount = useMemo(() => {
    let n = 0;
    if (filters.search) n++;
    if (filters.plan !== "all") n++;
    if (filters.status !== "any") n++;
    if (filters.signupFrom) n++;
    if (filters.signupTo) n++;
    if (filters.lastLoginWithinDays) n++;
    if (filters.inactiveOnly) n++;
    return n;
  }, [filters]);

  const setF = (patch: Partial<Filters>) => { setFilters((f) => ({ ...f, ...patch })); setPage(1); };

  return (
    <div className="p-5 sm:p-8 max-w-[1500px] mx-auto">
      <SaPageHeader
        eyebrow="Pessoas · Alunos"
        title="Gestão de alunos"
        description="Criar, editar, suspender, reativar e gerenciar planos dos alunos. Filtros avançados e busca em tempo real."
        actions={[
          { label: "Novo aluno", primary: true, icon: <Plus className="w-3.5 h-3.5" />, onClick: () => setCreateOpen(true) },
        ]}
      />

      {/* === Filtros === */}
      <SaCard
        title="Filtros & busca"
        description={`${total} alunos encontrados${activeFiltersCount ? ` · ${activeFiltersCount} filtro(s) ativo(s)` : ""}`}
        actions={
          <div className="flex items-center gap-2">
            <button className="sa-btn sa-btn-secondary" onClick={() => setShowAdvanced((v) => !v)}>
              <Filter className="w-3.5 h-3.5" /> {showAdvanced ? "Ocultar" : "Avançados"}
            </button>
            <button className="sa-btn sa-btn-secondary" onClick={() => { setFilters(DEFAULT_FILTERS); setPage(1); }}>
              <RefreshCw className="w-3.5 h-3.5" /> Limpar
            </button>
          </div>
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-4 gap-2.5">
          <div className="md:col-span-2 relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[var(--sa-text-soft)]" />
            <input
              value={filters.search}
              onChange={(e) => setF({ search: e.target.value })}
              placeholder="Buscar por nome, email ou telefone…"
              className="sa-input pl-8 w-full"
            />
          </div>
          <select className="sa-input" value={filters.plan} onChange={(e) => setF({ plan: e.target.value })}>
            <option value="all">Todos os planos</option>
            <option value="none">Sem plano</option>
            {plans.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
          <select className="sa-input" value={filters.status} onChange={(e) => setF({ status: e.target.value })}>
            <option value="any">Todos os status</option>
            <option value="active">Ativo</option>
            <option value="trialing">Em teste</option>
            <option value="past_due">Atrasado</option>
            <option value="canceled">Cancelado</option>
            <option value="inactive">Inativo</option>
            <option value="suspended">Suspenso</option>
          </select>
        </div>

        {showAdvanced && (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-2.5 mt-3 pt-3 border-t border-[var(--sa-border)]">
            <label className="text-[11.5px] text-[var(--sa-text-soft)]">
              Cadastro de
              <input type="date" className="sa-input w-full mt-1" value={filters.signupFrom} onChange={(e) => setF({ signupFrom: e.target.value })} />
            </label>
            <label className="text-[11.5px] text-[var(--sa-text-soft)]">
              Cadastro até
              <input type="date" className="sa-input w-full mt-1" value={filters.signupTo} onChange={(e) => setF({ signupTo: e.target.value })} />
            </label>
            <label className="text-[11.5px] text-[var(--sa-text-soft)]">
              Último acesso (dias)
              <input type="number" min={1} max={365} className="sa-input w-full mt-1" value={filters.lastLoginWithinDays} onChange={(e) => setF({ lastLoginWithinDays: e.target.value })} />
            </label>
            <label className="text-[11.5px] text-[var(--sa-text-soft)]">
              Ordenar por
              <div className="flex gap-1.5 mt-1">
                <select className="sa-input flex-1" value={filters.sortBy} onChange={(e) => setF({ sortBy: e.target.value as Filters["sortBy"] })}>
                  <option value="created_at">Cadastro</option>
                  <option value="last_sign_in_at">Último acesso</option>
                  <option value="email">Email</option>
                  <option value="display_name">Nome</option>
                </select>
                <select className="sa-input w-20" value={filters.sortDir} onChange={(e) => setF({ sortDir: e.target.value as Filters["sortDir"] })}>
                  <option value="desc">↓</option>
                  <option value="asc">↑</option>
                </select>
              </div>
            </label>
            <label className="md:col-span-4 flex items-center gap-2 text-[12px] text-[var(--sa-text-muted)]">
              <input type="checkbox" checked={filters.inactiveOnly} onChange={(e) => setF({ inactiveOnly: e.target.checked })} />
              Mostrar apenas alunos inativos (30+ dias sem acessar)
            </label>
          </div>
        )}
      </SaCard>

      {/* === Tabela === */}
      <div className="mt-5">
        <SaCard title="Lista de alunos" description="Resultados conforme filtros aplicados" padded={false}>
          {query.isLoading ? (
            <div className="p-10 text-center text-sm text-[var(--sa-text-soft)]">
              <Loader2 className="w-4 h-4 animate-spin inline mr-2" /> Carregando…
            </div>
          ) : query.isError ? (
            <div className="p-5 flex items-start gap-3 text-sm">
              <AlertTriangle className="w-5 h-5 text-[var(--sa-danger)] shrink-0" />
              <div className="text-[var(--sa-text-muted)]">
                {query.error instanceof Error ? query.error.message : "Erro ao carregar."}
              </div>
            </div>
          ) : rows.length === 0 ? (
            <div className="p-10 text-center text-sm text-[var(--sa-text-soft)]">
              <Users className="w-5 h-5 inline mb-1" />
              <div>Nenhum aluno corresponde aos filtros.</div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="sa-table w-full">
                <thead>
                  <tr>
                    <th>Aluno</th>
                    <th>Contato</th>
                    <th>Plano</th>
                    <th>Status</th>
                    <th>Cadastro</th>
                    <th>Último acesso</th>
                    <th className="text-right">Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id}>
                      <td>
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-full grid place-items-center text-[11px] font-bold text-white"
                               style={{ background: "var(--sa-gradient)" }}>
                            {(r.display_name ?? r.email ?? "?")[0]?.toUpperCase()}
                          </div>
                          <div className="leading-tight">
                            <div className="font-medium text-[var(--sa-text)]">{r.display_name ?? "—"}</div>
                            <div className="text-[11px] text-[var(--sa-text-soft)] sa-mono">{r.id.slice(0, 8)}…</div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <div className="leading-tight text-[12px]">
                          <div className="text-[var(--sa-text)]">{r.email ?? "—"}</div>
                          <div className="text-[var(--sa-text-soft)]">{r.phone ?? "—"}</div>
                        </div>
                      </td>
                      <td>
                        <span className="sa-badge">{r.plan ?? "sem plano"}</span>
                      </td>
                      <td>
                        <StatusBadge banned={r.banned} status={r.subscription_status} />
                      </td>
                      <td className="text-[12px] text-[var(--sa-text-muted)]">{fmtDate(r.created_at)}</td>
                      <td className="text-[12px] text-[var(--sa-text-muted)]">{fmtRelative(r.last_sign_in_at)}</td>
                      <td>
                        <div className="flex items-center gap-1 justify-end">
                          <button className="sa-icon-btn" title="Editar" onClick={() => setEditing(r)}>
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button className="sa-icon-btn" title="Trocar plano" onClick={() => setPlanFor(r)}>
                            <CreditCard className="w-3.5 h-3.5" />
                          </button>
                          {r.banned ? (
                            <button
                              className="sa-icon-btn"
                              title="Reativar"
                              onClick={() => suspendMut.mutate({ data: { userId: r.id, suspended: false } })}
                            >
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                            </button>
                          ) : (
                            <button
                              className="sa-icon-btn"
                              title="Suspender"
                              onClick={() => suspendMut.mutate({ data: { userId: r.id, suspended: true } })}
                            >
                              <Ban className="w-3.5 h-3.5 text-amber-400" />
                            </button>
                          )}
                          <button className="sa-icon-btn" title="Excluir" onClick={() => setConfirmDel(r)}>
                            <Trash2 className="w-3.5 h-3.5 text-rose-400" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Paginação */}
          {rows.length > 0 && (
            <div className="px-5 py-3 flex items-center justify-between border-t border-[var(--sa-border)] text-[12px] text-[var(--sa-text-soft)]">
              <span>Página <strong className="text-[var(--sa-text)]">{page}</strong> de {totalPages} · {total} alunos</span>
              <div className="flex items-center gap-1.5">
                <button className="sa-btn sa-btn-secondary" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button className="sa-btn sa-btn-secondary" disabled={page >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </SaCard>
      </div>

      {/* === Modais === */}
      {createOpen && <CreateStudentModal onClose={() => setCreateOpen(false)} onDone={() => { setCreateOpen(false); invalidate(); }} plans={plans} />}
      {editing && <EditStudentModal student={editing} onClose={() => setEditing(null)} onDone={() => { setEditing(null); invalidate(); }} />}
      {planFor && <ChangePlanModal student={planFor} plans={plans} onClose={() => setPlanFor(null)} onDone={() => { setPlanFor(null); invalidate(); }} />}
      {confirmDel && (
        <ConfirmModal
          title="Excluir aluno"
          message={`Tem certeza que deseja excluir ${confirmDel.display_name ?? confirmDel.email}? Esta ação é irreversível.`}
          loading={deleteMut.isPending}
          onClose={() => setConfirmDel(null)}
          onConfirm={() => deleteMut.mutate({ data: { userId: confirmDel.id } })}
        />
      )}
    </div>
  );
}

/* ============ Subcomponentes ============ */

function StatusBadge({ banned, status }: { banned: boolean; status: string | null }) {
  if (banned) return <span className="sa-badge sa-badge-warn">Suspenso</span>;
  const map: Record<string, { label: string; cls: string }> = {
    active:    { label: "Ativo",     cls: "sa-badge-success" },
    trialing:  { label: "Trial",     cls: "" },
    past_due:  { label: "Atrasado",  cls: "sa-badge-warn" },
    canceled:  { label: "Cancelado", cls: "" },
    inactive:  { label: "Inativo",   cls: "" },
  };
  const m = map[status ?? "inactive"] ?? map.inactive;
  return <span className={`sa-badge ${m.cls}`}>{m.label}</span>;
}

function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4 bg-black/70 backdrop-blur-sm" onClick={onClose}>
      <div
        className={`sa-card w-full ${wide ? "max-w-2xl" : "max-w-md"} p-0`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3 border-b border-[var(--sa-border)]">
          <h3 className="text-[14px] font-semibold text-[var(--sa-text)]">{title}</h3>
          <button onClick={onClose} className="sa-icon-btn"><X className="w-4 h-4" /></button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

function CreateStudentModal({ onClose, onDone, plans }: { onClose: () => void; onDone: () => void; plans: string[] }) {
  const [form, setForm] = useState({ email: "", password: "", display_name: "", phone: "", plan: "" });
  const [err, setErr] = useState<string | null>(null);
  const mut = useMutation({
    mutationFn: useServerFn(createStudent),
    onSuccess: onDone,
    onError: (e: Error) => setErr(e.message),
  });
  return (
    <Modal title="Novo aluno" onClose={onClose}>
      <div className="space-y-3">
        <Field label="Nome completo">
          <input className="sa-input w-full" value={form.display_name} onChange={(e) => setForm({ ...form, display_name: e.target.value })} />
        </Field>
        <Field label="Email">
          <input type="email" className="sa-input w-full" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        </Field>
        <Field label="Senha provisória (mín. 8)">
          <input type="text" className="sa-input w-full" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        </Field>
        <Field label="Telefone (opcional)">
          <input className="sa-input w-full" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+55…" />
        </Field>
        <Field label="Plano inicial (opcional)">
          <select className="sa-input w-full" value={form.plan} onChange={(e) => setForm({ ...form, plan: e.target.value })}>
            <option value="">Sem plano</option>
            {plans.map((p) => <option key={p} value={p}>{p}</option>)}
            <option value="premium_monthly">premium_monthly</option>
            <option value="premium_yearly">premium_yearly</option>
          </select>
        </Field>
        {err && <div className="text-[12px] text-rose-400">{err}</div>}
        <div className="flex justify-end gap-2 pt-2">
          <button className="sa-btn sa-btn-secondary" onClick={onClose}>Cancelar</button>
          <button
            className="sa-btn sa-btn-primary"
            disabled={mut.isPending || !form.email || form.password.length < 8 || !form.display_name}
            onClick={() => { setErr(null); mut.mutate({ data: { email: form.email, password: form.password, display_name: form.display_name, phone: form.phone, plan: form.plan || undefined } }); }}
          >
            {mut.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />} Criar
          </button>
        </div>
      </div>
    </Modal>
  );
}

function EditStudentModal({ student, onClose, onDone }: { student: StudentRow; onClose: () => void; onDone: () => void }) {
  const [form, setForm] = useState({
    display_name: student.display_name ?? "",
    email: student.email ?? "",
    phone: student.phone ?? "",
  });
  const [err, setErr] = useState<string | null>(null);
  const mut = useMutation({
    mutationFn: useServerFn(updateStudent),
    onSuccess: onDone,
    onError: (e: Error) => setErr(e.message),
  });
  return (
    <Modal title="Editar aluno" onClose={onClose}>
      <div className="space-y-3">
        <Field label="Nome"><input className="sa-input w-full" value={form.display_name} onChange={(e) => setForm({ ...form, display_name: e.target.value })} /></Field>
        <Field label="Email"><input type="email" className="sa-input w-full" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
        <Field label="Telefone"><input className="sa-input w-full" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Field>
        {err && <div className="text-[12px] text-rose-400">{err}</div>}
        <div className="flex justify-end gap-2 pt-2">
          <button className="sa-btn sa-btn-secondary" onClick={onClose}>Cancelar</button>
          <button
            className="sa-btn sa-btn-primary"
            disabled={mut.isPending}
            onClick={() => { setErr(null); mut.mutate({ data: { userId: student.id, display_name: form.display_name, email: form.email, phone: form.phone } }); }}
          >
            {mut.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Edit3 className="w-3.5 h-3.5" />} Salvar
          </button>
        </div>
      </div>
    </Modal>
  );
}

function ChangePlanModal({ student, plans, onClose, onDone }: { student: StudentRow; plans: string[]; onClose: () => void; onDone: () => void }) {
  const [plan, setPlan] = useState(student.plan ?? "");
  const [status, setStatus] = useState<"active" | "trialing" | "canceled" | "past_due" | "inactive">("active");
  const [err, setErr] = useState<string | null>(null);
  const mut = useMutation({
    mutationFn: useServerFn(changeStudentPlan),
    onSuccess: onDone,
    onError: (e: Error) => setErr(e.message),
  });
  return (
    <Modal title={`Trocar plano · ${student.display_name ?? student.email}`} onClose={onClose}>
      <div className="space-y-3">
        <Field label="Plano">
          <select className="sa-input w-full" value={plan} onChange={(e) => setPlan(e.target.value)}>
            <option value="">Remover assinatura</option>
            {plans.map((p) => <option key={p} value={p}>{p}</option>)}
            <option value="premium_monthly">premium_monthly</option>
            <option value="premium_yearly">premium_yearly</option>
            <option value="pro_monthly">pro_monthly</option>
          </select>
        </Field>
        <Field label="Status">
          <select className="sa-input w-full" value={status} onChange={(e) => setStatus(e.target.value as never)}>
            <option value="active">Ativo</option>
            <option value="trialing">Trial</option>
            <option value="past_due">Atrasado</option>
            <option value="canceled">Cancelado</option>
            <option value="inactive">Inativo</option>
          </select>
        </Field>
        {err && <div className="text-[12px] text-rose-400">{err}</div>}
        <div className="flex justify-end gap-2 pt-2">
          <button className="sa-btn sa-btn-secondary" onClick={onClose}>Cancelar</button>
          <button
            className="sa-btn sa-btn-primary"
            disabled={mut.isPending}
            onClick={() => { setErr(null); mut.mutate({ data: { userId: student.id, plan: plan || null, status } }); }}
          >
            {mut.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CreditCard className="w-3.5 h-3.5" />} Aplicar
          </button>
        </div>
      </div>
    </Modal>
  );
}

function ConfirmModal({ title, message, onClose, onConfirm, loading }: { title: string; message: string; onClose: () => void; onConfirm: () => void; loading?: boolean }) {
  return (
    <Modal title={title} onClose={onClose}>
      <p className="text-[13px] text-[var(--sa-text-muted)] mb-4">{message}</p>
      <div className="flex justify-end gap-2">
        <button className="sa-btn sa-btn-secondary" onClick={onClose}>Cancelar</button>
        <button className="sa-btn sa-btn-primary" disabled={loading} onClick={onConfirm} style={{ background: "var(--sa-danger)" }}>
          {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />} Confirmar
        </button>
      </div>
    </Modal>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="text-[11.5px] uppercase tracking-wide text-[var(--sa-text-soft)] font-semibold">{label}</span>
      <div className="mt-1">{children}</div>
    </label>
  );
}
