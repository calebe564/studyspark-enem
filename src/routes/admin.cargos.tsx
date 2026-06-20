import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  listUsersWithRoles,
  setUserRole,
  type UserRoleRow,
} from "@/lib/user-roles-admin.functions";
import {
  ShieldCheck, GraduationCap, BookOpenCheck, Search, Loader2, Crown,
} from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/admin/cargos")({
  component: AdminRolesPage,
  head: () => ({
    meta: [
      { title: "Cargos de usuários · Admin" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
});

const ROLE_OPTIONS = [
  { value: "admin",   label: "Admin",     icon: ShieldCheck,    color: "#a78bfa" },
  { value: "teacher", label: "Professor", icon: GraduationCap,  color: "#60a5fa" },
  { value: "student", label: "Aluno",     icon: BookOpenCheck,  color: "#34d399" },
] as const;

function AdminRolesPage() {
  const qc = useQueryClient();
  const fetchList = useServerFn(listUsersWithRoles);
  const updateRole = useServerFn(setUserRole);

  const [search, setSearch] = useState("");

  const usersQuery = useQuery({
    queryKey: ["admin-user-roles", search],
    queryFn: () => fetchList({ data: { search: search || undefined, limit: 100 } }),
  });

  const mutation = useMutation({
    mutationFn: (input: { userId: string; role: "admin" | "teacher" | "student" }) =>
      updateRole({ data: input }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-user-roles"] });
      toast.success("Papel atualizado");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const rows = (usersQuery.data ?? []) as UserRoleRow[];

  return (
    <div className="p-6 space-y-6">
      <header>
        <h1 className="text-2xl font-bold text-white flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-violet-300" />
          Cargos de usuários
        </h1>
        <p className="text-sm text-white/60 mt-1">
          Defina o papel de cada usuário. Cada pessoa tem exatamente um papel: admin,
          professor ou aluno. Super admins são gerenciados em outra tela.
        </p>
      </header>

      <div className="relative max-w-md">
        <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-white/40" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar por nome…"
          className="w-full pl-9 pr-3 py-2 rounded-lg bg-white/[0.04] border border-white/10 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-violet-400/50"
        />
      </div>

      <div className="rounded-xl border border-white/10 overflow-hidden bg-white/[0.02]">
        <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between text-xs">
          <span className="font-semibold text-white">
            {rows.length} usuário{rows.length === 1 ? "" : "s"}
          </span>
          {usersQuery.isFetching && (
            <span className="flex items-center gap-1 text-white/50">
              <Loader2 className="w-3 h-3 animate-spin" /> Carregando
            </span>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-white/[0.02] text-[10.5px] uppercase tracking-wider text-white/40">
              <tr>
                <th className="text-left px-4 py-2.5">Usuário</th>
                <th className="text-left px-3 py-2.5">Papel atual</th>
                <th className="text-right px-4 py-2.5">Alterar para</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {rows.map((u) => {
                const isSuper = u.roles.includes("super_admin");
                return (
                  <tr key={u.user_id} className="hover:bg-white/[0.02]">
                    <td className="px-4 py-2.5">
                      <div className="text-white">{u.display_name ?? "—"}</div>
                      <div className="text-[10.5px] font-mono text-white/40">{u.user_id}</div>
                    </td>
                    <td className="px-3 py-2.5">
                      {isSuper ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-300">
                          <Crown className="w-3 h-3" /> Super Admin
                        </span>
                      ) : (
                        <RoleBadge role={u.primary_role} />
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        {ROLE_OPTIONS.map((opt) => {
                          const Icon = opt.icon;
                          const active = u.primary_role === opt.value;
                          return (
                            <button
                              key={opt.value}
                              disabled={isSuper || active || mutation.isPending}
                              onClick={() =>
                                mutation.mutate({ userId: u.user_id, role: opt.value })
                              }
                              className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold transition ${
                                active
                                  ? "bg-white/10 text-white/70 cursor-default"
                                  : isSuper
                                    ? "opacity-30 cursor-not-allowed"
                                    : "border hover:bg-white/[0.04]"
                              }`}
                              style={
                                !active
                                  ? {
                                      borderColor: `${opt.color}55`,
                                      color: opt.color,
                                    }
                                  : undefined
                              }
                            >
                              <Icon className="w-3 h-3" />
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {!rows.length && !usersQuery.isLoading && (
                <tr>
                  <td colSpan={3} className="px-4 py-10 text-center text-white/40">
                    Nenhum usuário encontrado.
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

function RoleBadge({ role }: { role: UserRoleRow["primary_role"] }) {
  const opt = ROLE_OPTIONS.find((o) => o.value === role);
  if (!opt) {
    return <span className="text-[11px] text-white/40">sem papel</span>;
  }
  const Icon = opt.icon;
  return (
    <span
      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-semibold"
      style={{ background: `${opt.color}1a`, color: opt.color, border: `1px solid ${opt.color}40` }}
    >
      <Icon className="w-3 h-3" />
      {opt.label}
    </span>
  );
}
