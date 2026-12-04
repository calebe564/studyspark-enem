// Paleta de busca global do professor (⌘K): cursos, aulas e alunos dele.
import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { BookOpen, Loader2, PlayCircle, Search, User, X } from "lucide-react";
import {
  searchTeacherContent,
  type TeacherSearchResult,
} from "@/lib/teacher-search.functions";

const KIND_ICON = {
  course: BookOpen,
  lesson: PlayCircle,
  student: User,
} as const;

const KIND_LABEL = {
  course: "Curso",
  lesson: "Aula",
  student: "Aluno",
} as const;

export function TeacherSearchPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<TeacherSearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searched, setSearched] = useState(false);
  const searchFn = useServerFn(searchTeacherContent);

  useEffect(() => {
    if (!open) {
      setQuery("");
      setResults([]);
      setSearched(false);
      return;
    }
    const t = setTimeout(async () => {
      if (query.trim().length < 2) {
        setResults([]);
        setSearched(false);
        return;
      }
      setSearching(true);
      try {
        const r = await searchFn({ data: { query: query.trim() } });
        setResults(r.results);
        setSearched(true);
      } catch {
        setResults([]);
        setSearched(true);
      } finally {
        setSearching(false);
      }
    }, 300);
    return () => clearTimeout(t);
  }, [query, open, searchFn]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm flex items-start justify-center p-4 pt-[12vh]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-border bg-card shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Busca global do professor"
      >
        <div className="flex items-center gap-2 border-b border-border px-4 py-3">
          <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar cursos, aulas e alunos…"
            className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
          {searching ? (
            <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
          ) : (
            <button onClick={onClose} aria-label="Fechar busca" className="text-muted-foreground hover:text-foreground">
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        <div className="max-h-[50vh] overflow-y-auto p-2">
          {!searched && query.trim().length < 2 && (
            <p className="px-3 py-4 text-sm text-muted-foreground">
              Digite ao menos 2 caracteres para buscar nos seus cursos, aulas e alunos.
            </p>
          )}
          {searched && results.length === 0 && (
            <p className="px-3 py-4 text-sm text-muted-foreground">
              Nenhum resultado para “{query.trim()}”.
            </p>
          )}
          {results.map((r) => {
            const Icon = KIND_ICON[r.kind];
            return (
              <Link
                key={`${r.kind}:${r.id}`}
                to={r.to as never}
                onClick={onClose}
                className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm hover:bg-muted"
              >
                <Icon className="h-4 w-4 shrink-0 text-primary" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{r.title}</span>
                  <span className="block truncate text-xs text-muted-foreground">{r.subtitle}</span>
                </span>
                <span className="shrink-0 rounded-full border border-border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  {KIND_LABEL[r.kind]}
                </span>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
