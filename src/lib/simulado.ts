// Client-safe simulado helpers. Question content (statements + answer key)
// lives in `simulado-data.server.ts` and is served by `simulado.functions.ts`
// behind a premium gate.

export type SimArea = "linguagens" | "humanas" | "natureza" | "matematica";

export type SimQuestion = {
  id: string;
  area: SimArea;
  subject: string;
  difficulty: "facil" | "medio" | "dificil";
  statement: string;
  context?: string;
  alternatives: { letter: "A" | "B" | "C" | "D" | "E"; text: string }[];
  correct: "A" | "B" | "C" | "D" | "E";
  explanation: string;
};

/** Question shape sent to the client during the exam (no answer key). */
export type PublicSimQuestion = Omit<SimQuestion, "correct" | "explanation">;

export const AREA_META: Record<SimArea, { label: string; short: string; color: string; tint: string }> = {
  linguagens: { label: "Linguagens, Códigos e suas Tecnologias", short: "Linguagens", color: "from-amber-400 to-orange-500", tint: "text-amber-500" },
  humanas:    { label: "Ciências Humanas e suas Tecnologias",    short: "Humanas",    color: "from-rose-400 to-red-500",    tint: "text-rose-500" },
  natureza:   { label: "Ciências da Natureza e suas Tecnologias", short: "Natureza",   color: "from-emerald-400 to-teal-500", tint: "text-emerald-500" },
  matematica: { label: "Matemática e suas Tecnologias",          short: "Matemática", color: "from-cyan-400 to-blue-600",    tint: "text-cyan-500" },
};

// TRI approximation: penalizes inconsistency (acertar difícil e errar fácil)
export function calculateTRI(answers: Record<string, string>, questions: { id: string; correct: string; difficulty: SimQuestion["difficulty"] }[]): number {
  let score = 0;
  let weight = 0;
  const diffWeight = { facil: 0.7, medio: 1.0, dificil: 1.5 };

  questions.forEach((q) => {
    const w = diffWeight[q.difficulty];
    weight += w;
    if (answers[q.id] === q.correct) score += w;
  });

  const rate = weight > 0 ? score / weight : 0;
  const base = 300 + rate * 650;

  let inconsistency = 0;
  const easy = questions.filter((q) => q.difficulty === "facil");
  const hard = questions.filter((q) => q.difficulty === "dificil");
  const easyHits = easy.filter((q) => answers[q.id] === q.correct).length;
  const hardHits = hard.filter((q) => answers[q.id] === q.correct).length;
  if (easy.length && hard.length) {
    const easyRate = easyHits / easy.length;
    const hardRate = hardHits / hard.length;
    if (hardRate > easyRate) inconsistency = (hardRate - easyRate) * 60;
  }

  return Math.max(300, Math.min(950, Math.round(base - inconsistency)));
}

export function approvalChance(avg: number): { pct: number; label: string; color: string } {
  if (avg >= 750) return { pct: 92, label: "Altíssima", color: "text-emerald-500" };
  if (avg >= 680) return { pct: 78, label: "Muito alta", color: "text-emerald-500" };
  if (avg >= 600) return { pct: 60, label: "Alta", color: "text-cyan-500" };
  if (avg >= 520) return { pct: 42, label: "Média", color: "text-amber-500" };
  if (avg >= 450) return { pct: 25, label: "Baixa", color: "text-orange-500" };
  return { pct: 10, label: "Muito baixa", color: "text-rose-500" };
}
