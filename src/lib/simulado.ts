// Mock ENEM-style questions database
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

export const AREA_META: Record<SimArea, { label: string; short: string; color: string; tint: string }> = {
  linguagens: { label: "Linguagens, Códigos e suas Tecnologias", short: "Linguagens", color: "from-amber-400 to-orange-500", tint: "text-amber-500" },
  humanas:    { label: "Ciências Humanas e suas Tecnologias",    short: "Humanas",    color: "from-rose-400 to-red-500",    tint: "text-rose-500" },
  natureza:   { label: "Ciências da Natureza e suas Tecnologias", short: "Natureza",   color: "from-emerald-400 to-teal-500", tint: "text-emerald-500" },
  matematica: { label: "Matemática e suas Tecnologias",          short: "Matemática", color: "from-cyan-400 to-blue-600",    tint: "text-cyan-500" },
};

export const QUESTIONS: SimQuestion[] = [
  // Linguagens
  {
    id: "L1", area: "linguagens", subject: "Interpretação de texto", difficulty: "medio",
    context: '"A linguagem é a casa do ser. Em sua morada habita o homem." (Heidegger)',
    statement: "A afirmação do filósofo destaca a linguagem como:",
    alternatives: [
      { letter: "A", text: "Mero instrumento de comunicação utilitária." },
      { letter: "B", text: "Constitutiva da experiência humana e do pensamento." },
      { letter: "C", text: "Construção arbitrária sem relação com a realidade." },
      { letter: "D", text: "Reflexo direto e neutro do mundo concreto." },
      { letter: "E", text: "Privilégio de poucos falantes cultos." },
    ],
    correct: "B",
    explanation: "A metáfora da 'casa do ser' indica que a linguagem é constitutiva da existência e do pensamento humano.",
  },
  {
    id: "L2", area: "linguagens", subject: "Variação linguística", difficulty: "facil",
    statement: "Sobre variação linguística, é correto afirmar que:",
    alternatives: [
      { letter: "A", text: "Existe uma variedade superior às demais." },
      { letter: "B", text: "Todas as variedades têm igual valor linguístico." },
      { letter: "C", text: "A norma culta é a única forma 'certa'." },
      { letter: "D", text: "Gírias representam empobrecimento da língua." },
      { letter: "E", text: "Variações regionais devem ser eliminadas." },
    ],
    correct: "B",
    explanation: "Linguisticamente, todas as variedades são igualmente válidas e funcionais para seus contextos.",
  },
  {
    id: "L3", area: "linguagens", subject: "Figuras de linguagem", difficulty: "medio",
    context: '"Meu coração é um balde despejado." (Fernando Pessoa)',
    statement: "Na passagem, ocorre predominantemente:",
    alternatives: [
      { letter: "A", text: "Hipérbole" },
      { letter: "B", text: "Metonímia" },
      { letter: "C", text: "Metáfora" },
      { letter: "D", text: "Eufemismo" },
      { letter: "E", text: "Pleonasmo" },
    ],
    correct: "C",
    explanation: "Há comparação implícita entre coração e balde, característica da metáfora.",
  },
  // Humanas
  {
    id: "H1", area: "humanas", subject: "História do Brasil", difficulty: "medio",
    statement: "A Lei Áurea (1888) representou:",
    alternatives: [
      { letter: "A", text: "O fim das desigualdades raciais no Brasil." },
      { letter: "B", text: "A abolição formal da escravidão sem políticas de inclusão." },
      { letter: "C", text: "A imediata integração econômica dos libertos." },
      { letter: "D", text: "Um decreto de iniciativa exclusivamente popular." },
      { letter: "E", text: "Uma reforma agrária ampla." },
    ],
    correct: "B",
    explanation: "A abolição foi formal, sem políticas estruturadas de inclusão social e econômica dos libertos.",
  },
  {
    id: "H2", area: "humanas", subject: "Geografia", difficulty: "facil",
    statement: "O processo de urbanização brasileira no século XX foi marcado por:",
    alternatives: [
      { letter: "A", text: "Distribuição equilibrada da população no território." },
      { letter: "B", text: "Êxodo rural e crescimento desordenado das metrópoles." },
      { letter: "C", text: "Esvaziamento populacional do Sudeste." },
      { letter: "D", text: "Planejamento prévio das cidades." },
      { letter: "E", text: "Redução da população urbana." },
    ],
    correct: "B",
    explanation: "O êxodo rural alimentou o inchaço das grandes cidades, especialmente São Paulo e Rio.",
  },
  {
    id: "H3", area: "humanas", subject: "Filosofia", difficulty: "dificil",
    statement: 'Para Kant, "agir por dever" significa:',
    alternatives: [
      { letter: "A", text: "Agir conforme os próprios desejos." },
      { letter: "B", text: "Agir em conformidade com a lei moral universal." },
      { letter: "C", text: "Buscar sempre o prazer e evitar a dor." },
      { letter: "D", text: "Obedecer às leis do Estado sem questionar." },
      { letter: "E", text: "Seguir as tradições familiares." },
    ],
    correct: "B",
    explanation: "O imperativo categórico kantiano pauta a ação pela lei moral universal e racional.",
  },
  // Natureza
  {
    id: "N1", area: "natureza", subject: "Biologia - Ecologia", difficulty: "medio",
    statement: "A bioacumulação em cadeias alimentares ocorre porque:",
    alternatives: [
      { letter: "A", text: "Substâncias tóxicas são eliminadas em cada nível." },
      { letter: "B", text: "Poluentes não-biodegradáveis se concentram em níveis tróficos superiores." },
      { letter: "C", text: "Produtores absorvem mais toxinas que predadores." },
      { letter: "D", text: "A energia se acumula nos consumidores primários." },
      { letter: "E", text: "Decompositores aumentam a toxicidade." },
    ],
    correct: "B",
    explanation: "Substâncias persistentes (como mercúrio) se acumulam progressivamente até o topo da cadeia.",
  },
  {
    id: "N2", area: "natureza", subject: "Química", difficulty: "medio",
    statement: "Em uma reação exotérmica:",
    alternatives: [
      { letter: "A", text: "Há absorção de calor do meio." },
      { letter: "B", text: "A entalpia dos produtos é maior que a dos reagentes." },
      { letter: "C", text: "Há liberação de calor para o meio." },
      { letter: "D", text: "ΔH é positivo." },
      { letter: "E", text: "A reação é sempre espontânea." },
    ],
    correct: "C",
    explanation: "Reações exotérmicas liberam calor (ΔH < 0).",
  },
  {
    id: "N3", area: "natureza", subject: "Física", difficulty: "dificil",
    statement: "Um corpo em queda livre, desprezando a resistência do ar, possui:",
    alternatives: [
      { letter: "A", text: "Velocidade constante." },
      { letter: "B", text: "Aceleração crescente." },
      { letter: "C", text: "Aceleração constante igual à da gravidade." },
      { letter: "D", text: "Energia mecânica decrescente." },
      { letter: "E", text: "Energia cinética constante." },
    ],
    correct: "C",
    explanation: "Sem resistência do ar, a única força é o peso, gerando aceleração constante g ≈ 9,8 m/s².",
  },
  // Matemática
  {
    id: "M1", area: "matematica", subject: "Funções", difficulty: "medio",
    statement: "Se f(x) = 2x + 3, então f(5) vale:",
    alternatives: [
      { letter: "A", text: "8" }, { letter: "B", text: "10" }, { letter: "C", text: "13" }, { letter: "D", text: "15" }, { letter: "E", text: "16" },
    ],
    correct: "C",
    explanation: "f(5) = 2·5 + 3 = 13.",
  },
  {
    id: "M2", area: "matematica", subject: "Probabilidade", difficulty: "medio",
    statement: "Em um dado honesto de 6 faces, qual a probabilidade de sair número par?",
    alternatives: [
      { letter: "A", text: "1/6" }, { letter: "B", text: "1/3" }, { letter: "C", text: "1/2" }, { letter: "D", text: "2/3" }, { letter: "E", text: "5/6" },
    ],
    correct: "C",
    explanation: "Casos favoráveis: {2,4,6} = 3 em 6 → 1/2.",
  },
  {
    id: "M3", area: "matematica", subject: "Porcentagem", difficulty: "facil",
    statement: "Um produto custa R$ 200 e tem desconto de 15%. O preço final é:",
    alternatives: [
      { letter: "A", text: "R$ 150" }, { letter: "B", text: "R$ 170" }, { letter: "C", text: "R$ 175" }, { letter: "D", text: "R$ 180" }, { letter: "E", text: "R$ 185" },
    ],
    correct: "B",
    explanation: "200 - (200 × 0,15) = 200 - 30 = 170.",
  },
  {
    id: "M4", area: "matematica", subject: "Geometria", difficulty: "dificil",
    statement: "A área de um círculo de raio 5 cm é (π ≈ 3,14):",
    alternatives: [
      { letter: "A", text: "31,4 cm²" }, { letter: "B", text: "62,8 cm²" }, { letter: "C", text: "78,5 cm²" }, { letter: "D", text: "100 cm²" }, { letter: "E", text: "157 cm²" },
    ],
    correct: "C",
    explanation: "A = π·r² = 3,14 × 25 = 78,5 cm².",
  },
];

// TRI approximation: penalizes inconsistency (acertar difícil e errar fácil)
export function calculateTRI(answers: Record<string, string>, questions: SimQuestion[]): number {
  let score = 0;
  let weight = 0;
  const diffWeight = { facil: 0.7, medio: 1.0, dificil: 1.5 };

  questions.forEach((q) => {
    const w = diffWeight[q.difficulty];
    weight += w;
    if (answers[q.id] === q.correct) score += w;
  });

  const rate = weight > 0 ? score / weight : 0;
  // Map [0..1] to [300..950] (typical ENEM area range)
  const base = 300 + rate * 650;

  // Consistency penalty: acertou difícil e errou fácil → não é boa proficiência real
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
