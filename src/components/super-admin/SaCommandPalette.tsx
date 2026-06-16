import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { AnimatePresence, motion } from "framer-motion";
import { Search, ArrowRight, Command } from "lucide-react";

type Entry = { label: string; group: string; to: string; keywords?: string };

const ENTRIES: Entry[] = [
  { label: "Visão geral", group: "Operação", to: "/super-admin" },
  { label: "Relatórios", group: "Operação", to: "/super-admin/relatorios" },
  { label: "Financeiro", group: "Operação", to: "/super-admin/financeiro", keywords: "mrr stripe pagamentos receita" },
  { label: "Alunos", group: "Pessoas", to: "/super-admin/alunos", keywords: "usuários estudantes" },
  { label: "Professores", group: "Pessoas", to: "/super-admin/professores", keywords: "docentes" },
  { label: "Solicitações de Professores", group: "Pessoas", to: "/super-admin/solicitacoes-professores", keywords: "candidaturas aprovar" },
  { label: "Exclusões de Usuários", group: "Pessoas", to: "/super-admin/exclusoes-usuarios", keywords: "deletar remover auditoria" },
  { label: "Cursos", group: "Catálogo", to: "/super-admin/cursos" },
  { label: "Aulas", group: "Catálogo", to: "/super-admin/aulas", keywords: "lives gravações" },
  { label: "Configurações", group: "Sistema", to: "/super-admin/configuracoes", keywords: "ajustes segurança ia" },
];

export function SaCommandPalette({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [idx, setIdx] = useState(0);

  useEffect(() => { if (!open) { setQ(""); setIdx(0); } }, [open]);

  const results = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return ENTRIES;
    return ENTRIES.filter((e) =>
      `${e.label} ${e.group} ${e.keywords ?? ""}`.toLowerCase().includes(term)
    );
  }, [q]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowDown") { e.preventDefault(); setIdx((i) => Math.min(results.length - 1, i + 1)); }
      if (e.key === "ArrowUp")   { e.preventDefault(); setIdx((i) => Math.max(0, i - 1)); }
      if (e.key === "Enter")     {
        const r = results[idx];
        if (r) { navigate({ to: r.to as never }); onClose(); }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, results, idx, navigate, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[100] flex items-start justify-center pt-[14vh] px-4"
        >
          <div className="absolute inset-0 bg-black/70 backdrop-blur-md" onClick={onClose} />
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.18 }}
            className="relative sa-card sa-card-gradient w-full max-w-xl overflow-hidden"
          >
            <div className="flex items-center gap-3 px-4 h-14 border-b border-[var(--sa-border)]">
              <Search className="w-4 h-4 text-[var(--sa-text-soft)]" />
              <input
                autoFocus
                value={q}
                onChange={(e) => { setQ(e.target.value); setIdx(0); }}
                placeholder="Buscar módulos, pessoas, ações…"
                className="flex-1 bg-transparent outline-none text-[14px] text-[var(--sa-text)] placeholder:text-[var(--sa-text-soft)]"
              />
              <span className="sa-kbd">ESC</span>
            </div>
            <div className="max-h-[55vh] overflow-y-auto py-2">
              {results.length === 0 && (
                <div className="px-5 py-10 text-center text-[13px] text-[var(--sa-text-soft)]">
                  Nada encontrado para "<span className="text-[var(--sa-text)]">{q}</span>".
                </div>
              )}
              {results.map((r, i) => (
                <button
                  key={r.to}
                  onMouseEnter={() => setIdx(i)}
                  onClick={() => { navigate({ to: r.to as never }); onClose(); }}
                  className={`w-full text-left flex items-center gap-3 px-4 py-2.5 transition ${
                    idx === i ? "bg-[var(--sa-primary-soft)]" : "hover:bg-white/[0.03]"
                  }`}
                >
                  <span className="w-7 h-7 grid place-items-center rounded-md bg-white/[0.04] border border-[var(--sa-border)]">
                    <Command className="w-3.5 h-3.5 text-[var(--sa-text-muted)]" />
                  </span>
                  <span className="flex-1 min-w-0">
                    <div className="text-[13px] text-[var(--sa-text)] font-medium truncate">{r.label}</div>
                    <div className="text-[10.5px] text-[var(--sa-text-soft)] uppercase tracking-[0.14em]">{r.group}</div>
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 text-[var(--sa-text-soft)]" />
                </button>
              ))}
            </div>
            <div className="px-4 py-2 border-t border-[var(--sa-border)] flex items-center justify-between text-[10.5px] text-[var(--sa-text-soft)]">
              <span className="flex items-center gap-1.5"><span className="sa-kbd">↑↓</span> navegar</span>
              <span className="flex items-center gap-1.5"><span className="sa-kbd">↵</span> abrir</span>
              <span className="flex items-center gap-1.5"><span className="sa-kbd">⌘K</span> alternar</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
