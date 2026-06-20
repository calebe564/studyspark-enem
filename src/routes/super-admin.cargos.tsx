import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  listRolePermissions,
  setRolePermission,
  listStaffMembers,
  assignUserRole,
  STAFF_ROLES,
  ROLE_LABELS,
  PERMISSION_CATALOG,
  type StaffRole,
} from "@/lib/role-permissions.functions";
import {
  ShieldCheck, Crown, Users, UserPlus, Trash2, Check, Lock,
  Briefcase, Megaphone, LifeBuoy, GraduationCap, ShieldAlert,
} from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/super-admin/cargos")({
  component: RolesPage,
  head: () => ({
    meta: [
      { title: "Cargos & Permissões · Norta" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
});

const ROLE_ICON: Record<StaffRole, typeof Crown> = {
  super_admin: Crown,
  admin: ShieldCheck,
  financial: Briefcase,
  marketing: Megaphone,
  support: LifeBuoy,
  teacher: GraduationCap,
};

const ROLE_COLOR: Record<StaffRole, string> = {
  super_admin: "#facc15",
  admin: "#a78bfa",
  financial: "#34d399",
  marketing: "#fb923c",
  support: "#22d3ee",
  teacher: "#60a5fa",
};

function RolesPage() {
  const qc = useQueryClient();
  const listPerms = useServerFn(listRolePermissions);
  const togglePerm = useServerFn(setRolePermission);
  const listStaff = useServerFn(listStaffMembers);
  const assign = useServerFn(assignUserRole);

  const permsQuery = useQuery({
    queryKey: ["role-permissions"],
    queryFn: () => listPerms(),
  });
  const staffQuery = useQuery({
    queryKey: ["role-staff"],
    queryFn: () => listStaff(),
  });

  const matrix = useMemo(() => {
    const set = new Set<string>();
    for (const p of permsQuery.data ?? []) set.add(`${p.role}::${p.permission_key}`);
    return set;
  }, [permsQuery.data]);

  const toggleMutation = useMutation({
    mutationFn: (input: { role: string; permissionKey: string; enabled: boolean }) =>
      togglePerm({ data: input }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["role-permissions"] }),
    onError: (e: Error) => toast.error(e.message),
  });

  const assignMutation = useMutation({
    mutationFn: (input: {
      userId: string;
      role: "admin" | "financial" | "marketing" | "support" | "teacher" | "student";
      action: "grant" | "revoke";
    }) => assign({ data: input }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["role-staff"] });
      toast.success("Atribuição atualizada");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const groupedPerms = useMemo(() => {
    const groups = new Map<string, typeof PERMISSION_CATALOG>();
    for (const p of PERMISSION_CATALOG) {
      const arr = groups.get(p.group) ?? [];
      arr.push(p);
      groups.set(p.group, arr);
    }
    return Array.from(groups, ([group, items]) => ({ group, items }));
  }, []);

  const [newUserId, setNewUserId] = useState("");
  const [newRole, setNewRole] = useState<"admin" | "financial" | "marketing" | "support" | "teacher">("admin");

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.18em] text-[var(--sa-text-faint)] font-bold">
            <ShieldCheck className="w-3.5 h-3.5" /> Controle de acesso
          </div>
          <h1 className="text-2xl font-bold text-[var(--sa-text)] mt-1">
            Cargos & Permissões
          </h1>
          <p className="text-[13px] text-[var(--sa-text-soft)] mt-1">
            Defina o que cada cargo pode ver e fazer. Alunos nunca recebem permissões administrativas.
          </p>
        </div>
      </header>

      {/* Role cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {STAFF_ROLES.map((role) => {
          const Icon = ROLE_ICON[role];
          const color = ROLE_COLOR[role];
          const count = (permsQuery.data ?? []).filter((p) => p.role === role).length;
          return (
            <div
              key={role}
              className="sa-card p-3 border"
              style={{ borderColor: `${color}40`, background: `${color}0d` }}
            >
              <div className="flex items-center gap-2">
                <div
                  className="w-7 h-7 rounded grid place-items-center"
                  style={{ background: `${color}26`, color }}
                >
                  <Icon className="w-3.5 h-3.5" />
                </div>
                <div className="text-[12px] font-semibold text-[var(--sa-text)]">
                  {ROLE_LABELS[role]}
                </div>
              </div>
              <div className="mt-2 text-[10.5px] text-[var(--sa-text-soft)]">
                {role === "super_admin" ? "Acesso total" : `${count} permissões`}
              </div>
            </div>
          );
        })}
      </div>

      {/* Permissions matrix */}
      <div className="sa-card overflow-hidden">
        <div className="px-4 py-3 border-b border-[var(--sa-border)] flex items-center justify-between">
          <div className="text-[12px] font-semibold text-[var(--sa-text)]">
            Matriz de permissões
          </div>
          <div className="text-[10.5px] text-[var(--sa-text-faint)] flex items-center gap-1">
            <ShieldAlert className="w-3 h-3" /> Super Admin sempre tem acesso total
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-[12px]">
            <thead className="bg-white/[0.02] text-[10.5px] uppercase tracking-wider text-[var(--sa-text-faint)]">
              <tr>
                <th className="text-left px-4 py-2.5 sticky left-0 bg-[var(--sa-bg)]">Permissão</th>
                {STAFF_ROLES.map((r) => (
                  <th key={r} className="px-3 py-2.5 text-center min-w-[110px]">
                    {ROLE_LABELS[r]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--sa-border)]">
              {groupedPerms.map(({ group, items }) => (
                <>
                  <tr key={`g-${group}`} className="bg-white/[0.015]">
                    <td
                      colSpan={STAFF_ROLES.length + 1}
                      className="px-4 py-1.5 text-[10px] uppercase tracking-[0.18em] font-bold text-[var(--sa-text-faint)]"
                    >
                      {group}
                    </td>
                  </tr>
                  {items.map((p) => (
                    <tr key={p.key} className="hover:bg-white/[0.02]">
                      <td className="px-4 py-2 sticky left-0 bg-[var(--sa-bg)]">
                        <div className="text-[var(--sa-text)]">{p.label}</div>
                        <div className="text-[10.5px] font-mono text-[var(--sa-text-faint)]">{p.key}</div>
                      </td>
                      {STAFF_ROLES.map((role) => {
                        const enabled =
                          role === "super_admin" || matrix.has(`${role}::${p.key}`) || matrix.has(`${role}::*`);
                        const locked = role === "super_admin";
                        return (
                          <td key={role} className="px-3 py-2 text-center">
                            <button
                              disabled={locked || toggleMutation.isPending}
                              onClick={() =>
                                toggleMutation.mutate({
                                  role,
                                  permissionKey: p.key,
                                  enabled: !enabled,
                                })
                              }
                              className={`w-7 h-7 rounded grid place-items-center mx-auto transition ${
                                locked
                                  ? "bg-amber-400/10 text-amber-300 border border-amber-400/30 cursor-not-allowed"
                                  : enabled
                                    ? "bg-emerald-400/15 text-emerald-300 border border-emerald-400/40 hover:bg-emerald-400/25"
                                    : "bg-white/[0.03] text-[var(--sa-text-faint)] border border-[var(--sa-border)] hover:border-[var(--sa-border-strong)]"
                              }`}
                              title={locked ? "Acesso total" : enabled ? "Remover" : "Conceder"}
                            >
                              {locked ? <Lock className="w-3 h-3" /> : enabled ? <Check className="w-3.5 h-3.5" /> : ""}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Staff members */}
      <div className="sa-card overflow-hidden">
        <div className="px-4 py-3 border-b border-[var(--sa-border)] flex items-center justify-between">
          <div className="flex items-center gap-2 text-[12px] font-semibold text-[var(--sa-text)]">
            <Users className="w-3.5 h-3.5" /> Membros da equipe
          </div>
          <span className="text-[10.5px] text-[var(--sa-text-faint)]">
            {(staffQuery.data ?? []).length} pessoas com cargos
          </span>
        </div>

        <div className="px-4 py-3 border-b border-[var(--sa-border)] flex flex-wrap items-center gap-2 bg-white/[0.015]">
          <UserPlus className="w-3.5 h-3.5 text-[var(--sa-text-faint)]" />
          <input
            value={newUserId}
            onChange={(e) => setNewUserId(e.target.value)}
            placeholder="user_id (UUID)"
            className="sa-input flex-1 min-w-[260px]"
          />
          <select
            value={newRole}
            onChange={(e) =>
              setNewRole(e.target.value as "admin" | "financial" | "marketing" | "support" | "teacher")
            }
            className="sa-input"
          >
            <option value="admin">Admin</option>
            <option value="financial">Financeiro</option>
            <option value="marketing">Marketing</option>
            <option value="support">Suporte</option>
            <option value="teacher">Professor</option>
          </select>
          <button
            onClick={() => {
              if (!newUserId.trim()) return;
              assignMutation.mutate({ userId: newUserId.trim(), role: newRole, action: "grant" });
              setNewUserId("");
            }}
            className="sa-btn sa-btn-primary"
            disabled={assignMutation.isPending}
          >
            <Check className="w-3.5 h-3.5" /> Atribuir cargo
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-[12px]">
            <thead className="bg-white/[0.02] text-[10.5px] uppercase tracking-wider text-[var(--sa-text-faint)]">
              <tr>
                <th className="text-left px-4 py-2.5">Usuário</th>
                <th className="text-left px-3 py-2.5">Cargos</th>
                <th className="text-left px-3 py-2.5">Desde</th>
                <th className="text-right px-4 py-2.5">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--sa-border)]">
              {(staffQuery.data ?? []).map((s) => (
                <tr key={s.user_id} className="hover:bg-white/[0.02]">
                  <td className="px-4 py-2.5">
                    <div className="text-[var(--sa-text)]">{s.display_name ?? "—"}</div>
                    <div className="text-[10.5px] font-mono text-[var(--sa-text-faint)]">{s.user_id}</div>
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="flex flex-wrap gap-1">
                      {s.roles.map((r) => {
                        const color = ROLE_COLOR[r as StaffRole] ?? "#94a3b8";
                        return (
                          <span
                            key={r}
                            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10.5px] font-semibold"
                            style={{ background: `${color}1a`, color, border: `1px solid ${color}40` }}
                          >
                            {ROLE_LABELS[r as StaffRole] ?? r}
                          </span>
                        );
                      })}
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-[var(--sa-text-soft)]">
                    {new Date(s.created_at).toLocaleDateString("pt-BR")}
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <div className="inline-flex items-center gap-1">
                      {s.roles
                        .filter((r) => r !== "super_admin")
                        .map((r) => (
                          <button
                            key={r}
                            onClick={() =>
                              assignMutation.mutate({
                                userId: s.user_id,
                                role: r as "admin" | "financial" | "marketing" | "support" | "teacher",
                                action: "revoke",
                              })
                            }
                            className="sa-btn sa-btn-ghost px-2 text-rose-300 hover:text-rose-200"
                            title={`Remover ${ROLE_LABELS[r as StaffRole] ?? r}`}
                          >
                            <Trash2 className="w-3 h-3" /> {ROLE_LABELS[r as StaffRole] ?? r}
                          </button>
                        ))}
                    </div>
                  </td>
                </tr>
              ))}
              {!(staffQuery.data ?? []).length && !staffQuery.isLoading && (
                <tr>
                  <td colSpan={4} className="px-4 py-12 text-center text-[var(--sa-text-soft)]">
                    Nenhum membro com cargo administrativo.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
