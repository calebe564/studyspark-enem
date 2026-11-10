import {
  LayoutGrid,
  TrendingUp,
  Brain,
  Rocket,
  Sparkles,
  RotateCcw,
  PenSquare,
  ClipboardList,
  Trophy,
  Award,
  BadgeCheck,
  Store,
  ShoppingBag,
  Map,
  Users,
  Target,
  Stethoscope,
  Palette,
} from "lucide-react";

/**
 * Fonte única das "Ferramentas" do aluno.
 * Usada tanto no mega-menu da Navbar quanto no menu lateral do dashboard,
 * para que os dois sempre mostrem exatamente as mesmas funções.
 */

export type MoreItem = {
  to: string;
  label: string;
  icon: typeof LayoutGrid;
  badge?: { text: string; className: string };
};

// Badge palette unificada (gamificada)
export const BADGE = {
  new: "from-primary to-fuchsia-500 text-white", // novidade
  pro: "from-amber-500 to-orange-500 text-white", // premium / XP
  hot: "from-rose-600 to-orange-500 text-white", // urgência / live
  zen: "from-indigo-500 to-purple-600 text-white", // foco / mente
  star: "from-amber-400 to-yellow-500 text-black", // conquista
  auto: "from-sky-500 to-fuchsia-500 text-white", // automação
} as const;

export type ToolCategory = {
  key: string;
  label: string;
  items: MoreItem[];
};

export const toolCategories: ToolCategory[] = [
  {
    key: "estudo",
    label: "ESTUDO",
    items: [
      { to: "/performance", label: "Performance", icon: TrendingUp },
      { to: "/foco", label: "Foco", icon: Brain, badge: { text: "ZEN", className: BADGE.zen } },
      {
        to: "/sprint-enem",
        label: "Sprint",
        icon: Rocket,
        badge: { text: "30D", className: BADGE.hot },
      },
      { to: "/revisoes", label: "Revisões", icon: RotateCcw },
      { to: "/diagnostico", label: "Diagnóstico", icon: Stethoscope },
    ],
  },
  {
    key: "pratica",
    label: "PRÁTICA",
    items: [
      { to: "/ia", label: "IA", icon: Sparkles, badge: { text: "NEW", className: BADGE.new } },
      {
        to: "/redacao",
        label: "Redação",
        icon: PenSquare,
        badge: { text: "PRO", className: BADGE.pro },
      },
      { to: "/simulados", label: "Simulados", icon: ClipboardList },
    ],
  },
  {
    key: "progresso",
    label: "PROGRESSO",
    items: [
      { to: "/ranking", label: "Ranking", icon: Trophy },
      { to: "/conquistas", label: "Conquistas", icon: Award },
      {
        to: "/certificados",
        label: "Certificados",
        icon: BadgeCheck,
        badge: { text: "★", className: BADGE.star },
      },
      { to: "/metas", label: "Metas", icon: Target },
      { to: "/roadmap", label: "Roadmap", icon: Map },
    ],
  },
  {
    key: "extras",
    label: "EXTRAS",
    items: [
      {
        to: "/marketplace",
        label: "Marketplace",
        icon: ShoppingBag,
        badge: { text: "NEW", className: BADGE.new },
      },
      {
        to: "/recompensas",
        label: "Loja",
        icon: Store,
        badge: { text: "XP", className: BADGE.pro },
      },
      { to: "/comunidade", label: "Comunidade", icon: Users },
      { to: "/meus-cursos", label: "Meus cursos", icon: Store },
      { to: "/atividades", label: "Atividades", icon: ClipboardList, badge: { text: "NEW", className: BADGE.new } },
      { to: "/assinatura", label: "Assinatura", icon: BadgeCheck, badge: { text: "NEW", className: BADGE.new } },
      { to: "/marca", label: "Marca", icon: Palette, badge: { text: "NA", className: BADGE.new } },
    ],
  },
];

export const moreItems: MoreItem[] = toolCategories.flatMap((c) => c.items);
