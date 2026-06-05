import { supabase } from "@/integrations/supabase/client";

export type Competencia = {
  nome: string;
  nota: number;
  pontosFortes: string;
  pontosFracos: string;
  sugestao: string;
};

export type Trecho = {
  trecho: string;
  tipo: "positivo" | "atencao";
  comentario: string;
};

export type Repertorio = {
  titulo: string;
  categoria: string;
  comoUsar: string;
};

export type PrevisaoNota = {
  notaEstimada: number;
  faixa: string;
  confianca: "baixa" | "media" | "alta";
  justificativa: string;
};

export type ExemploNota1000 = {
  competenciaFoco: string;
  trechoOriginal: string;
  versaoNota1000: string;
  porqueFunciona: string;
};

export type Correction = {
  competencias: Competencia[];
  comentarioGeral: string;
  proximosPassos: string[];
  trechosDestaque: Trecho[];
  repertorios?: Repertorio[];
  previsaoNota?: PrevisaoNota;
  exemploNota1000?: ExemploNota1000;
  notaTotal: number;
};

export type EssayEntry = {
  id: string;
  theme: string;
  text: string;
  createdAt: string;
  correction: Correction;
  wordCount: number;
};

const STORAGE_KEY = "bomestudo:essays:v1";

export const COMPETENCIA_NAMES = [
  "Norma culta",
  "Compreensão do tema",
  "Argumentação",
  "Coesão textual",
  "Proposta de intervenção",
];

export function loadEssays(): EssayEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveEssay(entry: EssayEntry): EssayEntry[] {
  const all = [entry, ...loadEssays()];
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(all)); } catch {}
  return all;
}

export function deleteEssay(id: string): EssayEntry[] {
  const all = loadEssays().filter(e => e.id !== id);
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(all)); } catch {}
  return all;
}

export async function correctEssay(theme: string, text: string): Promise<Correction> {
  const { data, error } = await supabase.functions.invoke("essay-ai", {
    body: { theme, text },
  });
  if (error) {
    const msg = (error as any)?.message || "Erro ao corrigir redação";
    throw new Error(msg);
  }
  if ((data as any)?.error) throw new Error((data as any).error);
  return (data as any).correction as Correction;
}

export function gradeBand(nota: number): { label: string; color: string } {
  if (nota >= 900) return { label: "Excelente", color: "text-emerald-500" };
  if (nota >= 700) return { label: "Muito boa", color: "text-blue-500" };
  if (nota >= 500) return { label: "Mediana", color: "text-amber-500" };
  if (nota >= 300) return { label: "Em construção", color: "text-orange-500" };
  return { label: "Inicial", color: "text-red-500" };
}
