import { createFileRoute } from "@tanstack/react-router";
import { useState, useMemo } from "react";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  ShieldCheck, Loader2, AlertTriangle, RefreshCw, Search, X,
  CheckCircle2, XCircle, Crown, Plus, Braces,
  ArrowUp, ArrowDown,
} from "lucide-react";
import { listPremiumAccessLogs, type PremiumMetaFilter } from "@/lib/premium-logs.functions";

export const Route = createFileRoute("/admin/premium-logs")({
  component: AdminPremiumLogs,
  head: () => ({ meta: [{ title: "Logs Premium · Admin" }] }),
});

type MetaFilter = { key: string; op: PremiumMetaFilter["op"]; value: string };

type SortColumn = "created_at" | "user_id" | "resource" | "outcome";

type Filters = {
  userQuery: string;
  resource: string;
  outcome: "" | "allowed" | "denied";
  from: string; // yyyy-mm-ddTHH:mm
  to: string;
  metadataFilters: MetaFilter[];
  page: number;
  pageSize: number;
  sortColumn: SortColumn;
  sortDirection: "asc" | "desc";
};

const EMPTY: Filters = { userQuery: "", resource: "", outcome: "", from: "", to: "", metadataFilters: [], page: 1, pageSize: 50, sortColumn: "created_at", sortDirection: "desc" };

function toIso(local: string): string | undefined {
  if (!local) return undefined;
  const d = new Date(local);
  return isNaN(d.getTime()) ? undefined : d.toISOString();
}

function formatDate(s: string) {
  return new Date(s).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "medium" });
}

function AdminPremiumLogs() {
  const fetchLogs = useServerFn(listPremiumAccessLogs);
  const [draft, setDraft] = useState<Filters>(EMPTY);
  const [applied, setApplied] = useState<Filters>(EMPTY);

  const queryKey = useMemo(() => ["admin", "premium-logs", applied] as const, [applied]);

  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey,
    queryFn: () =>
      fetchLogs({
        data: {
          userQuery: applied.userQuery || undefined,
          resource: applied.resource || undefined,
          outcome: applied.outcome || undefined,
          from: toIso(applied.from),
          to: toIso(applied.to),
          metadataFilters: applied.metadataFilters
            .filter((m) => m.key.trim().length > 0)
            .map((m) => ({
              key: m.key.trim(),
              op: m.op,
              value: m.op === "exists" || m.op === "missing" ? undefined : m.value,
            })),
          page: applied.page,
          pageSize: applied.pageSize,
          sortColumn: applied.sortColumn,
          sortDirection: applied.sortDirection,
        },
      }),
    placeholderData: keepPreviousData,
  });

  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / applied.pageSize));

  function apply() {
    setApplied({ ...draft, page: 1 });
  }
  function reset() {
    setDraft(EMPTY);
    setApplied(EMPTY);
  }
  function goToPage(p: number) {
    setApplied((prev) => ({ ...prev, page: Math.min(Math.max(1, p), totalPages) }));
  }
  function toggleSort(column: SortColumn) {
    setApplied((prev) => {
      if (prev.sortColumn === column) {
        return { ...prev, sortDirection: prev.sortDirection === "asc" ? "desc" : "asc", page: 1 };
      }
      return { ...prev, sortColumn: column, sortDirection: "asc", page: 1 };
    });
    setDraft((prev) => {
      if (prev.sortColumn === column) {
        return { ...prev, sortDirection: prev.sortDirection === "asc" ? "desc" : "asc", page: 1 };
      }
      return { ...prev, sortColumn: column, sortDirection: "asc", page: 1 };
    });
  }

  const SortIcon = ({ column }: { column: SortColumn }) => {
    if (applied.sortColumn !== column) return <ArrowUp className="w-3 h-3 text-white/20" />;
    return applied.sortDirection === "asc"
      ? <ArrowUp className="w-3 h-3 text-fuchsia-400" />
      : <ArrowDown className="w-3 h-3 text-fuchsia-400" />;
  };

  const headerBtn = (column: SortColumn, label: string, className = "") => (
    <button
      onClick={() => toggleSort(column)}
      className={`flex items-center gap-1 hover:text-white transition-colors ${className}`}
    >
      {label}
      <SortIcon column={column} />
    </button>
  );

  return (
    <div className="space-y-6 p-6">
      <header className="flex items-start sm:items-center justify-between gap-4 flex-col sm:flex-row">
        <div>
          <Badge variant="outline" className="mb-2">Auditoria</Badge>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <ShieldCheck className="w-6 h-6 text-fuchsia-400" /> Logs de Acesso Premium
          </h1>
          <p className="text-sm text-white/60 mt-1">
            Cada tentativa de acessar conteúdo premium (aulas, simulados, etc.) registrada pelo
            <code className="mx-1 px-1.5 py-0.5 rounded bg-white/5">ensurePremium</code>.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
          <RefreshCw className={`w-4 h-4 mr-2 ${isFetching ? "animate-spin" : ""}`} /> Atualizar
        </Button>
      </header>

      {/* Filters */}
      <Card className="p-4 bg-white/[0.03] border-white/5">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="lg:col-span-2">
            <label className="text-xs text-white/50 mb-1 block">Usuário (UUID ou nome)</label>
            <Input
              value={draft.userQuery}
              onChange={(e) => setDraft({ ...draft, userQuery: e.target.value })}
              placeholder="UUID ou display_name"
            />
          </div>
          <div className="lg:col-span-2">
            <label className="text-xs text-white/50 mb-1 block">Recurso</label>
            <Input
              list="resource-options"
              value={draft.resource}
              onChange={(e) => setDraft({ ...draft, resource: e.target.value })}
              placeholder="lesson:abc, simulado:xyz…"
            />
            <datalist id="resource-options">
              {(data?.facets.resources ?? []).map((r) => <option key={r} value={r} />)}
            </datalist>
          </div>
          <div>
            <label className="text-xs text-white/50 mb-1 block">Resultado</label>
            <Select
              value={draft.outcome || "all"}
              onValueChange={(v) => setDraft({ ...draft, outcome: v === "all" ? "" : (v as Filters["outcome"]) })}
            >
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos</SelectItem>
                <SelectItem value="allowed">Permitido</SelectItem>
                <SelectItem value="denied">Negado</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="text-xs text-white/50 mb-1 block">Por página</label>
            <Select
              value={String(draft.pageSize)}
              onValueChange={(v) => setDraft({ ...draft, pageSize: Number(v) })}
            >
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {[25, 50, 100, 200].map((n) => <SelectItem key={n} value={String(n)}>{n}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="text-xs text-white/50 mb-1 block">De</label>
            <Input type="datetime-local" value={draft.from}
              onChange={(e) => setDraft({ ...draft, from: e.target.value })} />
          </div>
          <div>
            <label className="text-xs text-white/50 mb-1 block">Até</label>
            <Input type="datetime-local" value={draft.to}
              onChange={(e) => setDraft({ ...draft, to: e.target.value })} />
          </div>
        </div>

        {/* Metadata key/value filters */}
        <div className="mt-4 border-t border-white/5 pt-4">
          <div className="flex items-center justify-between mb-2">
            <label className="text-xs text-white/60 flex items-center gap-1.5">
              <Braces className="w-3.5 h-3.5 text-fuchsia-400" />
              Filtros de metadata
              <span className="text-white/30">— ex.: <code className="text-white/50">lesson_id</code>, <code className="text-white/50">plan</code>, <code className="text-white/50">source</code></span>
            </label>
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                setDraft({
                  ...draft,
                  metadataFilters: [...draft.metadataFilters, { key: "", op: "eq", value: "" }],
                })
              }
            >
              <Plus className="w-3.5 h-3.5 mr-1" /> Adicionar
            </Button>
          </div>
          {draft.metadataFilters.length === 0 ? (
            <p className="text-xs text-white/40 italic">
              Nenhum filtro de metadata. Adicione um para buscar por chaves/valores específicos no JSON.
            </p>
          ) : (
            <div className="space-y-2">
              {draft.metadataFilters.map((mf, idx) => {
                const needsValue = mf.op !== "exists" && mf.op !== "missing";
                return (
                  <div key={idx} className="grid gap-2 sm:grid-cols-[1fr_140px_1fr_auto] items-center">
                    <Input
                      value={mf.key}
                      placeholder="chave (ex.: lesson_id)"
                      onChange={(e) => {
                        const next = [...draft.metadataFilters];
                        next[idx] = { ...mf, key: e.target.value };
                        setDraft({ ...draft, metadataFilters: next });
                      }}
                    />
                    <Select
                      value={mf.op}
                      onValueChange={(v) => {
                        const next = [...draft.metadataFilters];
                        next[idx] = { ...mf, op: v as MetaFilter["op"] };
                        setDraft({ ...draft, metadataFilters: next });
                      }}
                    >
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="eq">= igual</SelectItem>
                        <SelectItem value="neq">≠ diferente</SelectItem>
                        <SelectItem value="ilike">contém</SelectItem>
                        <SelectItem value="exists">existe</SelectItem>
                        <SelectItem value="missing">não existe</SelectItem>
                      </SelectContent>
                    </Select>
                    <Input
                      value={mf.value}
                      disabled={!needsValue}
                      placeholder={needsValue ? "valor" : "—"}
                      onChange={(e) => {
                        const next = [...draft.metadataFilters];
                        next[idx] = { ...mf, value: e.target.value };
                        setDraft({ ...draft, metadataFilters: next });
                      }}
                    />
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => {
                        const next = draft.metadataFilters.filter((_, i) => i !== idx);
                        setDraft({ ...draft, metadataFilters: next });
                      }}
                      aria-label="Remover filtro"
                    >
                      <X className="w-4 h-4" />
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 mt-4">
          <Button onClick={apply} size="sm"><Search className="w-4 h-4 mr-2" /> Filtrar</Button>
          <Button onClick={reset} size="sm" variant="ghost"><X className="w-4 h-4 mr-2" /> Limpar</Button>
          <div className="ml-auto text-xs text-white/50">
            {isLoading ? "Carregando…" : <>{total.toLocaleString("pt-BR")} eventos</>}
          </div>
        </div>
      </Card>

      {/* Results */}
      <Card className="bg-white/[0.03] border-white/5 overflow-hidden">
        {isError ? (
          <div className="p-6 flex items-center gap-2 text-destructive text-sm">
            <AlertTriangle className="w-4 h-4" />
            {(error as Error)?.message ?? "Erro ao carregar logs."}
          </div>
        ) : isLoading ? (
          <div className="p-10 flex items-center justify-center text-white/50 text-sm">
            <Loader2 className="w-4 h-4 mr-2 animate-spin" /> Carregando logs…
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="border-white/5 hover:bg-transparent">
                    <TableHead className="w-[170px]">{headerBtn("created_at", "Data")}</TableHead>
                    <TableHead>{headerBtn("user_id", "Usuário")}</TableHead>
                    <TableHead>{headerBtn("resource", "Recurso")}</TableHead>
                    <TableHead className="w-[120px]">{headerBtn("outcome", "Resultado")}</TableHead>
                    <TableHead>Motivo</TableHead>
                    <TableHead className="w-[80px]">Flags</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data?.rows.length === 0 && (
                    <TableRow><TableCell colSpan={6} className="text-center text-white/50 py-10">
                      Nenhum evento para os filtros aplicados.
                    </TableCell></TableRow>
                  )}
                  {data?.rows.map((r) => (
                    <TableRow key={r.id} className="border-white/5">
                      <TableCell className="text-xs text-white/70 whitespace-nowrap">{formatDate(r.created_at)}</TableCell>
                      <TableCell className="text-xs">
                        <div className="font-medium text-white">{r.user_display_name || "—"}</div>
                        <div className="text-white/40 font-mono text-[10px]">{r.user_id ?? "anon"}</div>
                      </TableCell>
                      <TableCell className="text-xs font-mono text-white/80">{r.resource}</TableCell>
                      <TableCell>
                        {r.outcome === "allowed" ? (
                          <Badge className="bg-emerald-500/15 text-emerald-400 border-emerald-500/30">
                            <CheckCircle2 className="w-3 h-3 mr-1" /> Permitido
                          </Badge>
                        ) : (
                          <Badge className="bg-rose-500/15 text-rose-400 border-rose-500/30">
                            <XCircle className="w-3 h-3 mr-1" /> Negado
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-xs text-white/70">{r.reason ?? "—"}</TableCell>
                      <TableCell className="text-xs">
                        <div className="flex flex-col gap-1">
                          {r.is_admin && <Badge variant="outline" className="text-amber-400 border-amber-500/30 w-fit"><Crown className="w-3 h-3 mr-1" /> Admin</Badge>}
                          {r.has_active_subscription && <Badge variant="outline" className="text-sky-400 border-sky-500/30 w-fit">Premium</Badge>}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {/* Pagination */}
            <div className="flex items-center justify-between gap-3 px-4 py-3 border-t border-white/5 text-xs text-white/60">
              <div>Página {applied.page} de {totalPages}</div>
              <div className="flex items-center gap-2">
                <Button size="sm" variant="outline" onClick={() => goToPage(applied.page - 1)} disabled={applied.page <= 1}>Anterior</Button>
                <Button size="sm" variant="outline" onClick={() => goToPage(applied.page + 1)} disabled={applied.page >= totalPages}>Próxima</Button>
              </div>
            </div>
          </>
        )}
      </Card>
    </div>
  );
}
