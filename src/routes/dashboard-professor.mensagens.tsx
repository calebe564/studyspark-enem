import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { MessagesSquare, Send, Plus, Trash2, Paperclip } from "lucide-react";
import { toast } from "sonner";
import { RoleGuard } from "@/components/RoleGuard";
import { TeacherLayout } from "@/components/layouts/TeacherLayout";
import { TeacherCard } from "@/components/teacher/TeacherCard";
import {
  listThreads,
  getThreadMessages,
  sendThreadMessage,
  startThread,
  deleteThread,
} from "@/lib/teacher-messages.functions";
import { listTeacherStudents } from "@/lib/teacher-students.functions";

export const Route = createFileRoute("/dashboard-professor/mensagens")({
  component: Page,
  head: () => ({
    meta: [
      { title: "Mensagens · PROVAZ" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
});

function Page() {
  return (
    <RoleGuard allow={["super_admin", "admin", "teacher"]}>
      <TeacherLayout>
        <Messages />
      </TeacherLayout>
    </RoleGuard>
  );
}

function Messages() {
  const fetchThreads = useServerFn(listThreads);
  const fetchMessages = useServerFn(getThreadMessages);
  const send = useServerFn(sendThreadMessage);
  const start = useServerFn(startThread);
  const remove = useServerFn(deleteThread);
  const fetchStudents = useServerFn(listTeacherStudents);
  const qc = useQueryClient();

  const [activeId, setActiveId] = useState<string | null>(null);
  const [body, setBody] = useState("");
  const [attachment, setAttachment] = useState("");
  const [newOpen, setNewOpen] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  const threadsQ = useQuery({
    queryKey: ["teacher-threads"],
    queryFn: () => fetchThreads(),
    refetchInterval: 20_000,
  });
  const threads = threadsQ.data ?? [];

  const messagesQ = useQuery({
    queryKey: ["teacher-thread-messages", activeId],
    enabled: !!activeId,
    queryFn: () => fetchMessages({ data: { threadId: activeId! } }),
    refetchInterval: 15_000,
  });

  const studentsQ = useQuery({
    queryKey: ["teacher-students-picker"],
    enabled: newOpen,
    queryFn: () => fetchStudents({ data: { page: 1, pageSize: 100 } }),
  });

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messagesQ.data]);

  const sendMut = useMutation({
    mutationFn: () =>
      send({
        data: {
          threadId: activeId!,
          body: body.trim(),
          ...(attachment.trim() ? { attachment_url: attachment.trim(), attachment_name: "anexo" } : {}),
        },
      }),
    onSuccess: () => {
      setBody("");
      setAttachment("");
      qc.invalidateQueries({ queryKey: ["teacher-thread-messages", activeId] });
      qc.invalidateQueries({ queryKey: ["teacher-threads"] });
    },
    onError: (e: Error) => toast.error(e.message || "Falha ao enviar"),
  });

  const startMut = useMutation({
    mutationFn: (peerId: string) => start({ data: { peerId, peerKind: "student" } }),
    onSuccess: (r) => {
      toast.success("Conversa aberta");
      setNewOpen(false);
      setActiveId(r.id);
      qc.invalidateQueries({ queryKey: ["teacher-threads"] });
    },
    onError: (e: Error) => toast.error(e.message || "Falha ao abrir conversa"),
  });

  const delMut = useMutation({
    mutationFn: (threadId: string) => remove({ data: { threadId } }),
    onSuccess: () => {
      toast.success("Conversa excluída");
      setActiveId(null);
      qc.invalidateQueries({ queryKey: ["teacher-threads"] });
    },
    onError: (e: Error) => toast.error(e.message || "Falha ao excluir"),
  });

  const active = threads.find((t) => t.id === activeId) ?? null;

  return (
    <div className="p-4 md:p-6 space-y-5">
      <header className="space-y-1">
        <div className="flex items-center gap-2 text-xs uppercase tracking-widest text-cyan-300">
          <MessagesSquare className="w-4 h-4" /> Crescimento · Mensagens
        </div>
        <h1 className="text-2xl md:text-3xl font-bold">Chat interno</h1>
        <p className="text-white/60 text-sm">
          Converse com alunos, administradores e suporte. Envie links de arquivos.
        </p>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-[300px_1fr] gap-4">
        <TeacherCard glow="none" className="p-3 space-y-2 h-fit">
          <button
            onClick={() => setNewOpen((v) => !v)}
            className="w-full inline-flex items-center justify-center gap-2 h-9 rounded-lg bg-emerald-400/15 border border-emerald-400/30 text-emerald-200 text-sm"
          >
            <Plus className="w-4 h-4" /> Nova conversa
          </button>

          {newOpen && (
            <div className="rounded-lg border border-white/10 bg-white/[0.03] p-2 max-h-64 overflow-y-auto space-y-1">
              {studentsQ.isLoading ? (
                <div className="text-xs text-white/40 p-2">Carregando alunos…</div>
              ) : (studentsQ.data?.rows ?? []).length === 0 ? (
                <div className="text-xs text-white/40 p-2">Nenhum aluno nas suas turmas.</div>
              ) : (
                (studentsQ.data?.rows ?? []).map((s) => (
                  <button
                    key={s.id}
                    onClick={() => startMut.mutate(s.id)}
                    className="w-full text-left px-2 py-1.5 rounded-md text-sm text-white/70 hover:bg-white/5"
                  >
                    {s.display_name ?? "Aluno"}
                  </button>
                ))
              )}
            </div>
          )}

          {threadsQ.isLoading ? (
            <div className="text-xs text-white/40 p-2">Carregando conversas…</div>
          ) : threads.length === 0 ? (
            <div className="text-xs text-white/40 p-2">Nenhuma conversa ainda.</div>
          ) : (
            threads.map((t) => (
              <button
                key={t.id}
                onClick={() => setActiveId(t.id)}
                className={`w-full text-left px-3 py-2 rounded-lg border transition ${
                  activeId === t.id
                    ? "bg-white/[0.06] border-emerald-400/30"
                    : "bg-transparent border-transparent hover:bg-white/[0.03]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium truncate">{t.peer_name ?? "Usuário"}</span>
                  {t.unread > 0 && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-emerald-400 text-black font-bold">
                      {t.unread}
                    </span>
                  )}
                </div>
                <div className="text-xs text-white/40 truncate">{t.last_message ?? "Sem mensagens"}</div>
              </button>
            ))
          )}
        </TeacherCard>

        <TeacherCard glow="none" className="flex flex-col min-h-[420px]">
          {!active ? (
            <div className="flex-1 grid place-items-center text-white/40 text-sm p-10">
              Selecione uma conversa para começar.
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between px-4 py-3 border-b border-white/5">
                <div>
                  <div className="text-sm font-medium">{active.peer_name ?? "Usuário"}</div>
                  <div className="text-[11px] text-white/40 uppercase tracking-wider">
                    {active.peer_kind}
                  </div>
                </div>
                <button
                  onClick={() => {
                    if (confirm("Excluir esta conversa e todas as mensagens?")) delMut.mutate(active.id);
                  }}
                  className="p-2 rounded-lg text-white/40 hover:text-rose-300 hover:bg-white/5"
                  aria-label="Excluir conversa"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-2 max-h-[50vh]">
                {messagesQ.isLoading ? (
                  <div className="text-white/40 text-sm">Carregando mensagens…</div>
                ) : (messagesQ.data ?? []).length === 0 ? (
                  <div className="text-white/40 text-sm">Envie a primeira mensagem.</div>
                ) : (
                  (messagesQ.data ?? []).map((m) => {
                    const mine = m.sender_id !== active.peer_id;
                    return (
                      <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                        <div
                          className={`max-w-[75%] rounded-xl px-3 py-2 text-sm ${
                            mine
                              ? "bg-emerald-400/15 border border-emerald-400/25"
                              : "bg-white/[0.05] border border-white/10"
                          }`}
                        >
                          <p className="whitespace-pre-wrap">{m.body}</p>
                          {m.attachment_url && (
                            <a
                              href={m.attachment_url}
                              target="_blank"
                              rel="noreferrer"
                              className="mt-1 inline-flex items-center gap-1 text-xs text-cyan-300 underline"
                            >
                              <Paperclip className="w-3 h-3" /> {m.attachment_name ?? "anexo"}
                            </a>
                          )}
                          <div className="text-[10px] text-white/35 mt-1">
                            {new Date(m.created_at).toLocaleString("pt-BR")}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={endRef} />
              </div>

              <div className="border-t border-white/5 p-3 space-y-2">
                <input
                  value={attachment}
                  onChange={(e) => setAttachment(e.target.value)}
                  placeholder="Link de anexo (opcional)"
                  className="w-full h-8 px-3 rounded-lg bg-white/[0.04] border border-white/10 text-xs placeholder:text-white/25"
                />
                <div className="flex gap-2">
                  <input
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && body.trim()) sendMut.mutate();
                    }}
                    placeholder="Escreva uma mensagem…"
                    className="flex-1 h-10 px-3 rounded-lg bg-white/[0.04] border border-white/10 text-sm placeholder:text-white/30 focus:outline-none focus:border-emerald-400/40"
                  />
                  <button
                    disabled={!body.trim() || sendMut.isPending}
                    onClick={() => sendMut.mutate()}
                    className="inline-flex items-center gap-1.5 h-10 px-4 rounded-lg bg-emerald-400/15 border border-emerald-400/30 text-emerald-200 text-sm disabled:opacity-40"
                  >
                    <Send className="w-4 h-4" /> Enviar
                  </button>
                </div>
              </div>
            </>
          )}
        </TeacherCard>
      </div>
    </div>
  );
}
