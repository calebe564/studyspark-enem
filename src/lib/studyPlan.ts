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

export interface QuizQuestion {
  id: string;
  area: AreaKey;
  question: string;
  options: { label: string; weight: number }[]; // 0..1
}

// 8 questões: 2 por área, auto-avaliação rápida
export const QUIZ: QuizQuestion[] = [
  {
    id: "m1", area: "matematica",
    question: "Como você se sente resolvendo questões de funções e geometria?",
    options: [
      { label: "Travo já no enunciado", weight: 0.15 },
      { label: "Acerto algumas com dificuldade", weight: 0.4 },
      { label: "Acerto a maioria", weight: 0.7 },
      { label: "Domino o assunto", weight: 0.95 },
    ],
  },
  {
    id: "m2", area: "matematica",
    question: "Probabilidade e estatística:",
    options: [
      { label: "Nunca entendi direito", weight: 0.2 },
      { label: "Sei o básico", weight: 0.45 },
      { label: "Resolvo bem", weight: 0.75 },
      { label: "Tranquilo", weight: 0.95 },
    ],
  },
  {
    id: "l1", area: "linguagens",
    question: "Interpretação de textos longos:",
    options: [
      { label: "Me perco no meio", weight: 0.2 },
      { label: "Acerto na metade das vezes", weight: 0.5 },
      { label: "Geralmente acerto", weight: 0.78 },
      { label: "É meu forte", weight: 0.95 },
    ],
  },
  {
    id: "l2", area: "linguagens",
    question: "Redação ENEM (estrutura dissertativa-argumentativa):",
    options: [
      { label: "Não sei estruturar", weight: 0.2 },
      { label: "Sei a estrutura, mas erro", weight: 0.5 },
      { label: "Tiro acima de 700", weight: 0.78 },
      { label: "Tiro acima de 900", weight: 0.95 },
    ],
  },
  {
    id: "h1", area: "humanas",
    question: "História do Brasil (Colônia até República):",
    options: [
      { label: "Confundo períodos", weight: 0.25 },
      { label: "Lembro de partes", weight: 0.5 },
      { label: "Domino bem", weight: 0.78 },
      { label: "Sei tudo de cor", weight: 0.95 },
    ],
  },
  {
    id: "h2", area: "humanas",
    question: "Geografia (clima, geopolítica, urbanização):",
    options: [
      { label: "Bem fraco", weight: 0.25 },
      { label: "Médio", weight: 0.55 },
      { label: "Bom", weight: 0.78 },
      { label: "Excelente", weight: 0.95 },
    ],
  },
  {
    id: "n1", area: "natureza",
    question: "Física (cinemática, energia, eletricidade):",
    options: [
      { label: "Detesto e não entendo", weight: 0.15 },
      { label: "Sei algumas fórmulas", weight: 0.45 },
      { label: "Resolvo bem", weight: 0.75 },
      { label: "Mando muito", weight: 0.95 },
    ],
  },
  {
    id: "n2", area: "natureza",
    question: "Química e Biologia em geral:",
    options: [
      { label: "Tudo embolado na cabeça", weight: 0.2 },
      { label: "Sei o básico", weight: 0.5 },
      { label: "Acerto a maioria", weight: 0.78 },
      { label: "Domínio total", weight: 0.95 },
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
    { title: "Geometria plana — áreas", duration: 25 },
    { title: "Porcentagem e juros", duration: 20 },
    { title: "Probabilidade básica", duration: 25 },
    { title: "Estatística e gráficos", duration: 20 },
  ],
  linguagens: [
    { title: "Interpretação de texto", duration: 25 },
    { title: "Redação — estrutura", duration: 35 },
    { title: "Figuras de linguagem", duration: 15 },
    { title: "Literatura — modernismo", duration: 25 },
  ],
  humanas: [
    { title: "Brasil República", duration: 30 },
    { title: "Geopolítica mundial", duration: 25 },
    { title: "Filosofia — iluminismo", duration: 20 },
    { title: "Sociologia clássica", duration: 25 },
  ],
  natureza: [
    { title: "Cinemática", duration: 30 },
    { title: "Termoquímica", duration: 25 },
    { title: "Genética mendeliana", duration: 25 },
    { title: "Eletricidade básica", duration: 30 },
  ],
};

export function generatePlan(answers: Record<string, number>): StudyPlan {
  // calcula score por área (0..100)
  const scores: AreaScore[] = AREAS.map((a) => {
    const qs = QUIZ.filter((q) => q.area === a.key);
    const vals = qs.map((q) => answers[q.id] ?? 0.3);
    const avg = vals.reduce((s, v) => s + v, 0) / vals.length;
    const score = Math.round(avg * 100);
    return { key: a.key, name: a.name, color: a.color, score, topic: topicFor(score, a.key) };
  });

  const overall = scores.reduce((s, x) => s + x.score, 0) / scores.length;
  // ENEM: ~400 a 950 mapeados
  const currentScore = Math.round(420 + overall * 4.6);
  const targetScore = Math.min(980, currentScore + 168);

  let level = "Iniciante";
  if (overall >= 40) level = "Iniciante+";
  if (overall >= 55) level = "Intermediário";
  if (overall >= 70) level = "Avançado";
  if (overall >= 85) level = "Expert";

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
