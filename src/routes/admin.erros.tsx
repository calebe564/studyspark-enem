import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { listAppErrorLogs, type AppErrorLogRow } from "@/lib/error-logs.functions";
import { AlertTriangle, RefreshCw, ChevronDown, ChevronUp } from "lucide-react";

export const Route = createFileRoute("/admin/erros")({
  component: ErrorLogsPage,
  head: () => ({
    meta: [
      { title: "Erros em produção · Admin · PROVAZ" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
});

function fmtAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60_000);
  if (m < 1) return "agora";
  if (m < 60) return `${m} min atrás`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} h atrás`;
  return `${Math.floor(h / 24)} d atrás`;
}

function LogRow({ log }: { log: AppErrorLogRow }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.02]">
      <button
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center gap-3 p-3 text-left"
      >
        <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
        <div className="flex-1 min-w-0">
          <div className="text-sm font-medium truncate">{log.message}</div>
          <div className="text-[11px] text-white/40 mt-0.5">
            {log.source} · {fmtAgo(log.created_at)}
            {log.url ? ` · ${new URL(log.url).pathname}` : ""}
          </div>
        </div>
        {open ? (
          <ChevronUp className="w-4 h-4 text-white/40" />
        ) : (
          <ChevronDown className="w-4 h-4 text-white/40" />
        )}
      </button>
      {open && (
        <div className="px-3 pb-3 space-y-2 text-xs text-white/60">
          {log.stack && (
            <pre className="whitespace-pre-wrap break-all bg-black/30 rounded-lg p-3 text-[11px] leading-relaxed">
              {log.stack}
            </pre>
          )}
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-white/40">
            {log.url && <span>URL: {log.url}</span>}
            {log.user_id && <span>Usuário: {log.user_id}</span>}
            {log.user_agent && <span className="truncate max-w-full">UA: {log.user_agent}</span>}
          </div>
        </div>
      )}
    </div>
  );
}

function ErrorLogsPage() {
  const list = useServerFn(listAppErrorLogs);
  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: ["admin-error-logs"],
    queryFn: () => list({ data: undefined }),
  });

  const logs = data?.logs ?? [];

  return (
    <div className="p-4 sm:p-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between gap-3 mb-5">
        <div>
          <h1 className="text-lg font-semibold">Erros em produção</h1>
          <p className="text-xs text-white/40 mt-0.5">
            Erros capturados automaticamente no navegador dos usuários (últimos 200)
          </p>
        </div>
        <button
          onClick={() => refetch()}
          disabled={isFetching}
          className="text-xs px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 flex items-center gap-1.5 disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? "animate-spin" : ""}`} /> Atualizar
        </button>
      </div>

      {isLoading ? (
        <div className="text-sm text-white/40">Carregando…</div>
      ) : logs.length === 0 ? (
        <div className="rounded-xl border border-white/10 bg-white/[0.02] p-8 text-center">
          <AlertTriangle className="w-8 h-8 mx-auto text-white/20" />
          <p className="mt-3 text-sm text-white/50">Nenhum erro registrado ainda. Bom sinal.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {logs.map((log) => (
            <LogRow key={log.id} log={log} />
          ))}
        </div>
      )}
    </div>
  );
}
