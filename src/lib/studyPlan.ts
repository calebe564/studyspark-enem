export type AreaKey = "matematica" | "linguagens" | "humanas" | "natureza";

export interface AreaInfo {
  key: AreaKey;
  name: string;
  short: string;
  color: string;
}

export const AREAS: AreaInfo[] = [
  { key: "matematica", name: "Matemática", short: "Mat", color: "oklch(0.52 0.24 290)" },
  { key: "linguagens", name: "Linguagens", short: "Ling", color: "oklch(0.58 0.20 250)" },
  { key: "humanas", name: "Ciências Humanas", short: "Hum", color: "oklch(0.68 0.20 285)" },
  { key: "natureza", name: "Ciências da Natureza", short: "Nat", color: "oklch(0.60 0.22 270)" },
];

export type Difficulty = "facil" | "medio" | "dificil";

export interface QuizQuestion {
  id: string;
  area: AreaKey;
  difficulty: Difficulty;
  question: string;
  options: { label: string; weight: number }[]; // correto = 1, errado = 0
}

// 12 questões objetivas - 3 por área, dificuldade progressiva (fácil → difícil)
export const QUIZ: QuizQuestion[] = [
  // ===== LINGUAGENS (mais leve para abrir) =====
  {
    id: "l1", area: "linguagens", difficulty: "facil",
    question: "Na frase \"O aluno estudou bastante para a prova\", a palavra \"bastante\" funciona como:",
    options: [
      { label: "Substantivo", weight: 0 },
      { label: "Advérbio de intensidade", weight: 1 },
      { label: "Adjetivo", weight: 0 },
      { label: "Pronome", weight: 0 },
    ],
  },
  {
    id: "l2", area: "linguagens", difficulty: "medio",
    question: "Qual figura de linguagem aparece em \"Seus olhos são duas estrelas\"?",
    options: [
      { label: "Metonímia", weight: 0 },
      { label: "Hipérbole", weight: 0 },
      { label: "Metáfora", weight: 1 },
      { label: "Eufemismo", weight: 0 },
    ],
  },
  {
    id: "l3", area: "linguagens", difficulty: "dificil",
    question: "Na redação ENEM, a competência 4 avalia principalmente:",
    options: [
      { label: "Domínio da norma culta", weight: 0 },
      { label: "Conhecimento de mecanismos linguísticos para argumentação (coesão)", weight: 1 },
      { label: "Proposta de intervenção", weight: 0 },
      { label: "Compreensão do tema", weight: 0 },
    ],
  },

  // ===== MATEMÁTICA =====
  {
    id: "m1", area: "matematica", difficulty: "facil",
    question: "Quanto é 30% de 250?",
    options: [
      { label: "55", weight: 0 },
      { label: "65", weight: 0 },
      { label: "75", weight: 1 },
      { label: "85", weight: 0 },
    ],
  },
  {
    id: "m2", area: "matematica", difficulty: "medio",
    question: "Se f(x) = 2x² − 3x + 1, qual o valor de f(2)?",
    options: [
      { label: "1", weight: 0 },
      { label: "3", weight: 1 },
      { label: "5", weight: 0 },
      { label: "7", weight: 0 },
    ],
  },
  {
    id: "m3", area: "matematica", difficulty: "dificil",
    question: "Em uma urna há 4 bolas vermelhas e 6 azuis. Tirando 2 bolas sem reposição, qual a probabilidade de ambas serem vermelhas?",
    options: [
      { label: "2/15", weight: 1 },
      { label: "4/25", weight: 0 },
      { label: "1/5", weight: 0 },
      { label: "3/10", weight: 0 },
    ],
  },

  // ===== CIÊNCIAS HUMANAS =====
  {
    id: "h1", area: "humanas", difficulty: "facil",
    question: "A Proclamação da República no Brasil ocorreu em:",
    options: [
      { label: "1822", weight: 0 },
      { label: "1888", weight: 0 },
      { label: "1889", weight: 1 },
      { label: "1930", weight: 0 },
    ],
  },
  {
    id: "h2", area: "humanas", difficulty: "medio",
    question: "O conceito de \"mais-valia\" foi desenvolvido por:",
    options: [
      { label: "Max Weber", weight: 0 },
      { label: "Karl Marx", weight: 1 },
      { label: "Émile Durkheim", weight: 0 },
      { label: "Auguste Comte", weight: 0 },
    ],
  },
  {
    id: "h3", area: "humanas", difficulty: "dificil",
    question: "A Guerra Fria (1947–1991) caracterizou-se principalmente por:",
    options: [
      { label: "Conflito armado direto entre EUA e URSS", weight: 0 },
      { label: "Disputa ideológica e geopolítica bipolar sem confronto militar direto", weight: 1 },
      { label: "Aliança militar entre EUA e URSS contra a China", weight: 0 },
      { label: "Domínio econômico exclusivo da Europa", weight: 0 },
    ],
  },

  // ===== CIÊNCIAS DA NATUREZA =====
  {
    id: "n1", area: "natureza", difficulty: "facil",
    question: "A unidade de medida de força no Sistema Internacional é:",
    options: [
      { label: "Joule (J)", weight: 0 },
      { label: "Newton (N)", weight: 1 },
      { label: "Watt (W)", weight: 0 },
      { label: "Pascal (Pa)", weight: 0 },
    ],
  },
  {
    id: "n2", area: "natureza", difficulty: "medio",
    question: "A fotossíntese ocorre principalmente em qual organela da célula vegetal?",
    options: [
      { label: "Mitocôndria", weight: 0 },
      { label: "Ribossomo", weight: 0 },
      { label: "Cloroplasto", weight: 1 },
      { label: "Núcleo", weight: 0 },
    ],
  },
  {
    id: "n3", area: "natureza", difficulty: "dificil",
    question: "Qual o pH aproximado de uma solução com [H⁺] = 1 × 10⁻⁴ mol/L?",
    options: [
      { label: "2", weight: 0 },
      { label: "4", weight: 1 },
      { label: "7", weight: 0 },
      { label: "10", weight: 0 },
    ],
  },
];

export interface AreaScore {
  key: AreaKey;
  name: string;
  score: number; // 0..100
  color: string;
  topic: string; // tópico de foco gerado
}

export interface Mission {
  id: string;
  area: AreaKey;
  title: string;
  duration: number; // minutos
  xp: number;
  premium?: boolean;
  done?: boolean;
}

export interface OnboardingPrefs {
  daysPerWeek: number;        // 1..7
  minutesPerDay: number;      // 15..240
  primaryFocus: AreaKey;      // área principal
  examDate?: string;          // ISO yyyy-mm-dd
  goal?: string;              // curso/sonho
  completedAt: number;        // epoch ms
}

export interface StudyPlan {
  createdAt: number;
  scores: AreaScore[];
  level: string;
  currentScore: number; // nota ENEM projetada atual
  targetScore: number;
  missions: Mission[];
  xp: number;
  streak: number;
  userLevel: number;
  onboarding?: OnboardingPrefs;
}

const FOCUS_TOPICS: Record<AreaKey, { weak: string; mid: string; strong: string }> = {
  matematica: { weak: "Foco em frações, porcentagem e funções básicas", mid: "Reforçar geometria e probabilidade", strong: "Polir matemática financeira e estatística" },
  linguagens: { weak: "Treinar interpretação de texto e gramática", mid: "Aprofundar literatura e redação", strong: "Aprimorar repertório para nota 1000" },
  humanas: { weak: "Revisar história do Brasil e geografia básica", mid: "Aprofundar Brasil República e geopolítica", strong: "Conexões filosofia + sociologia + atualidades" },
  natureza: { weak: "Construir base em física, química e biologia", mid: "Treinar genética, ecologia e mecânica", strong: "Polir química orgânica e eletromagnetismo" },
};

function topicFor(score: number, area: AreaKey) {
  const t = FOCUS_TOPICS[area];
  if (score < 50) return t.weak;
  if (score < 75) return t.mid;
  return t.strong;
}

const MISSION_BANK: Record<AreaKey, { title: string; duration: number }[]> = {
  matematica: [
    { title: "Funções do 2º grau", duration: 30 },
    { title: "Geometria plana - áreas", duration: 25 },
    { title: "Porcentagem e juros", duration: 20 },
    { title: "Probabilidade básica", duration: 25 },
    { title: "Estatística e gráficos", duration: 20 },
  ],
  linguagens: [
    { title: "Interpretação de texto", duration: 25 },
    { title: "Redação - estrutura", duration: 35 },
    { title: "Figuras de linguagem", duration: 15 },
    { title: "Literatura - modernismo", duration: 25 },
  ],
  humanas: [
    { title: "Brasil República", duration: 30 },
    { title: "Geopolítica mundial", duration: 25 },
    { title: "Filosofia - iluminismo", duration: 20 },
    { title: "Sociologia clássica", duration: 25 },
  ],
  natureza: [
    { title: "Cinemática", duration: 30 },
    { title: "Termoquímica", duration: 25 },
    { title: "Genética mendeliana", duration: 25 },
    { title: "Eletricidade básica", duration: 30 },
  ],
};

const DIFFICULTY_WEIGHT: Record<Difficulty, number> = { facil: 1, medio: 1.5, dificil: 2 };

export function generatePlan(answers: Record<string, number>): StudyPlan {
  // calcula score por área (0..100), ponderado pela dificuldade
  const scores: AreaScore[] = AREAS.map((a) => {
    const qs = QUIZ.filter((q) => q.area === a.key);
    let total = 0;
    let max = 0;
    qs.forEach((q) => {
      const w = DIFFICULTY_WEIGHT[q.difficulty];
      const ans = answers[q.id] ?? 0;
      total += ans * w;
      max += w;
    });
    const score = Math.round((total / max) * 100);
    return { key: a.key, name: a.name, color: a.color, score, topic: topicFor(score, a.key) };
  });

  const overall = scores.reduce((s, x) => s + x.score, 0) / scores.length;
  const currentScore = Math.round(420 + overall * 4.6);
  const targetScore = Math.min(980, currentScore + 168);

  // 3 níveis claros
  let level: "Iniciante" | "Intermediário" | "Avançado" = "Iniciante";
  if (overall >= 70) level = "Avançado";
  else if (overall >= 45) level = "Intermediário";


  // missões do dia: prioriza áreas mais fracas
  const ordered = [...scores].sort((a, b) => a.score - b.score);
  const missions: Mission[] = [];
  let id = 1;
  ordered.forEach((s, idx) => {
    const bank = MISSION_BANK[s.key];
    const pick = bank[idx % bank.length];
    const isWeak = s.score < 60;
    missions.push({
      id: `mi-${id++}`,
      area: s.key,
      title: pick.title,
      duration: pick.duration,
      xp: 100 + Math.round((100 - s.score) * 1.2),
      premium: idx >= 2 && !isWeak ? true : false,
    });
  });
  // adiciona uma missão extra premium (simulado)
  missions.push({
    id: `mi-${id++}`, area: ordered[0].key,
    title: "Simulado relâmpago semanal", duration: 45, xp: 400, premium: true,
  });

  return {
    createdAt: Date.now(),
    scores, level, currentScore, targetScore,
    missions, xp: 0, streak: 1, userLevel: 1,
  };
}

export const STORAGE_KEY = "bee-study-plan-v1";
