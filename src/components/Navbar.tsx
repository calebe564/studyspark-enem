import { Link, useLocation, useRouter } from "@tanstack/react-router";
import {
  LogOut,
  User,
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
  Workflow,
  Stethoscope,
  Palette,
  Search,
  Home,
  Tv,
  ArrowLeft,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ThemeToggle } from "@/components/ThemeToggle";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useAuth } from "@/hooks/useAuth";
import { useRoles } from "@/hooks/useRoles";
import { NotificationBell } from "@/components/NotificationBell";
import { OfflineQueuePopover } from "@/components/OfflineQueuePopover";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { Logo } from "@/components/Logo";
import { ShieldCheck } from "lucide-react";

type MoreItem = {
  to: string;
  label: string;
  icon: typeof LayoutGrid;
  badge?: { text: string; className: string };
};

const primaryItems: MoreItem[] = [
  { to: "/", label: "Início", icon: Home },
  { to: "/dashboard", label: "Dashboard", icon: LayoutGrid },
  { to: "/aula", label: "Aula", icon: Tv },
  {
    to: "/eventos",
    label: "Eventos",
    icon: Tv,
    badge: { text: "LIVE", className: "from-rose-500 to-rose-500 text-white" },
  },
];

// Badge palette unificada (gamificada)
const BADGE = {
  new: "from-primary to-fuchsia-500 text-white", // novidade
  pro: "from-amber-500 to-orange-500 text-white", // premium / XP
  hot: "from-rose-600 to-orange-500 text-white", // urgência / live
  zen: "from-indigo-500 to-purple-600 text-white", // foco / mente
  star: "from-amber-400 to-yellow-500 text-black", // conquista
  auto: "from-sky-500 to-fuchsia-500 text-white", // automação
} as const;

type ToolCategory = {
  key: string;
  label: string;
  items: MoreItem[];
};

const toolCategories: ToolCategory[] = [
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

      { to: "/marca", label: "Marca", icon: Palette, badge: { text: "NA", className: BADGE.new } },
    ],
  },
];

const moreItems: MoreItem[] = toolCategories.flatMap((c) => c.items);

function highlightMatch(text: string, query: string) {
  const term = query.trim();
  if (!term) return text;
  const norm = (s: string) =>
    s
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  const haystack = norm(text);
  const needle = norm(term);
  const idx = haystack.indexOf(needle);
  if (idx === -1) return text;
  // Map back to original indices (NFD removed only combining marks; lengths still align 1:1 here)
  const before = text.slice(0, idx);
  const match = text.slice(idx, idx + needle.length);
  const after = text.slice(idx + needle.length);
  return (
    <>
      {before}
      <mark className="bg-primary/25 text-primary font-semibold rounded px-0.5">{match}</mark>
      {after}
    </>
  );
}

function ToolGridItem({
  item,
  onClick,
  query = "",
}: {
  item: MoreItem;
  onClick: () => void;
  query?: string;
}) {
  const ariaLabel = item.badge ? `${item.label} (${item.badge.text})` : item.label;
  return (
    <Link
      to={item.to}
      onClick={onClick}
      role="menuitem"
      aria-label={ariaLabel}
      data-tool-item
      activeOptions={{ exact: true }}
      activeProps={{
        "aria-current": "page",
        className:
          "group flex flex-col items-center justify-center gap-1.5 px-2 py-3 rounded-lg text-center bg-gradient-to-br from-primary/15 to-fuchsia-500/10 ring-1 ring-primary/40 shadow-sm",
      }}
      inactiveProps={{
        className:
          "group flex flex-col items-center justify-center gap-1.5 px-2 py-3 rounded-lg text-center hover:bg-muted/70 focus-visible:bg-muted/70 transition-colors",
      }}
      className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
    >
      <div className="w-9 h-9 rounded-lg bg-gradient-cta/10 group-hover:bg-gradient-cta/20 group-data-[status=active]:bg-gradient-cta/25 flex items-center justify-center text-primary">
        <item.icon className="w-4 h-4" aria-hidden="true" />
      </div>
      <div className="flex items-center gap-1 flex-wrap justify-center">
        <span className="text-[11px] font-medium leading-none group-data-[status=active]:text-primary group-data-[status=active]:font-semibold">
          {highlightMatch(item.label, query)}
        </span>
        {item.badge && (
          <span
            aria-hidden="true"
            className={`text-[8px] font-bold bg-gradient-to-r px-1 py-0.5 rounded-full ${item.badge.className}`}
          >
            {item.badge.text}
          </span>
        )}
      </div>
    </Link>
  );
}

// Roving keyboard navigation (arrows/Home/End) across tool links inside a container.
function handleToolGridKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
  const keys = ["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight", "Home", "End"];
  if (!keys.includes(e.key)) return;
  const container = e.currentTarget;
  const items = Array.from(container.querySelectorAll<HTMLAnchorElement>("[data-tool-item]"));
  if (items.length === 0) return;
  const active = document.activeElement as HTMLElement | null;
  const idx = active ? items.indexOf(active as HTMLAnchorElement) : -1;
  e.preventDefault();
  let next = idx;
  if (e.key === "ArrowDown" || e.key === "ArrowRight")
    next = idx < 0 ? 0 : (idx + 1) % items.length;
  else if (e.key === "ArrowUp" || e.key === "ArrowLeft")
    next = idx <= 0 ? items.length - 1 : idx - 1;
  else if (e.key === "Home") next = 0;
  else if (e.key === "End") next = items.length - 1;
  items[next]?.focus();
}

export function Navbar() {
  const [moreOpen, setMoreOpen] = useState(false);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [toolQuery, setToolQuery] = useState("");
  const [mobileToolQuery, setMobileToolQuery] = useState("");
  const { user, signOut } = useAuth();
  const { isAdmin, isSuperAdmin } = useRoles();

  // Refs para gerenciar foco no menu de Ferramentas (acessibilidade WAI-ARIA).
  const toolsTriggerRef = useRef<HTMLButtonElement>(null);
  const toolsSearchRef = useRef<HTMLInputElement>(null);
  const toolsListRef = useRef<HTMLDivElement>(null);
  const wasOpenRef = useRef(false);

  // Refs para gerenciar foco da Sheet mobile (mesma garantia do Popover).
  const sheetTriggerRef = useRef<HTMLButtonElement>(null);
  const sheetWasOpenRef = useRef(false);

  // Ao abrir, move foco para o primeiro item interativo (busca).
  // Ao fechar, devolve o foco ao botão disparador.
  useEffect(() => {
    if (moreOpen) {
      wasOpenRef.current = true;
      const t = window.setTimeout(() => toolsSearchRef.current?.focus(), 0);
      return () => window.clearTimeout(t);
    }
    if (wasOpenRef.current) {
      wasOpenRef.current = false;
      toolsTriggerRef.current?.focus();
    }
  }, [moreOpen]);

  // Mesma lógica para a Sheet mobile: ao fechar (inclusive via ESC),
  // restaura o foco ao avatar/disparador.
  useEffect(() => {
    if (mobileSheetOpen) {
      sheetWasOpenRef.current = true;
      return;
    }
    if (sheetWasOpenRef.current) {
      sheetWasOpenRef.current = false;
      sheetTriggerRef.current?.focus();
    }
  }, [mobileSheetOpen]);

  // ArrowDown a partir da busca pula para o primeiro link de ferramenta.
  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      const first = toolsListRef.current?.querySelector<HTMLAnchorElement>("[data-tool-item]");
      if (first) {
        e.preventDefault();
        first.focus();
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      setMoreOpen(false);
    }
  };

  // ESC explícito em qualquer ponto do Popover/Sheet - garante o fechamento
  // mesmo se algum filho consumir o evento antes do Radix tratá-lo.
  const handlePopoverKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      setMoreOpen(false);
    }
  };
  const handleSheetKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      setMobileSheetOpen(false);
    }
  };

  const close = () => setMobileSheetOpen(false);

  const norm = (s: string) =>
    s
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();

  const filterCats = (q: string) => {
    const term = norm(q.trim());
    if (!term) return toolCategories;
    return toolCategories
      .map((c) => ({
        ...c,
        items: c.items.filter(
          (i) =>
            norm(i.label).includes(term) ||
            norm(i.to).includes(term) ||
            (i.badge ? norm(i.badge.text).includes(term) : false),
        ),
      }))
      .filter((c) => c.items.length > 0);
  };

  const desktopCats = filterCats(toolQuery);
  const mobileCats = filterCats(mobileToolQuery);

  const router = useRouter();
  const location = useLocation();
  const toolRoutes = new Set(moreItems.map((i) => i.to));
  const isOnTool = toolRoutes.has(location.pathname);
  const handleBack = () => {
    if (window.history.length > 1) router.history.back();
    else router.navigate({ to: "/dashboard" });
  };

  return (
    <header
      role="banner"
      className="sticky top-0 z-50 backdrop-blur-lg bg-background/70 border-b border-border/50"
    >
      <nav
        id="site-nav"
        aria-label="Navegação principal"
        className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-2 md:gap-4"
      >
        <div className="flex items-center gap-2 shrink-0 min-w-0">
          {user && isOnTool && (
            <button
              type="button"
              onClick={handleBack}
              aria-label="Voltar"
              className="p-2 -ml-2 rounded-lg hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          )}
          <Logo
            variant="dark"
            imgClassName="h-9 sm:h-11 dark:!h-6 sm:dark:!h-7"
          />
        </div>

        {/* Desktop primary nav */}
        {user && (
          <div className="hidden md:flex items-center gap-4 lg:gap-6 text-sm font-medium shrink-0">
            <Link to="/dashboard" className="hover:text-primary transition-colors">
              Dashboard
            </Link>
            <Link to="/aula" className="hover:text-primary transition-colors">
              Aula
            </Link>
            <Link
              to="/eventos"
              className="hover:text-primary transition-colors flex items-center gap-1"
            >
              Eventos
              <span className="text-[9px] font-bold bg-rose-500 text-white px-1.5 py-0.5 rounded-full">
                LIVE
              </span>
            </Link>
          </div>
        )}
        {!user && (
          <div className="hidden md:flex items-center gap-4 lg:gap-6 text-sm font-medium shrink-0">
            <a href="/#recursos" className="hover:text-primary transition-colors">
              Recursos
            </a>
            <Link to="/pricing" className="hover:text-primary transition-colors">
              Planos
            </Link>
            <a href="/#como-funciona" className="hover:text-primary transition-colors">
              Como funciona
            </a>
            <a href="/#depoimentos" className="hover:text-primary transition-colors">
              Depoimentos
            </a>
          </div>
        )}

        {/* Right side controls */}
        <div className="flex items-center gap-2 lg:gap-3 shrink-0">
          <Link to="/busca" className="p-2 hover:bg-muted rounded-lg" aria-label="Buscar">
            <Search className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
          </Link>
          {user && <OfflineQueuePopover />}
          {user && <NotificationBell />}

          {/* Aba "Ferramentas" ao lado da foto de perfil */}
          {user && (
            <Popover open={moreOpen} onOpenChange={setMoreOpen}>
              <PopoverTrigger asChild>
                <button
                  ref={toolsTriggerRef}
                  type="button"
                  aria-label="Abrir menu de ferramentas"
                  aria-haspopup="menu"
                  aria-expanded={moreOpen}
                  className="flex items-center gap-1.5 px-2.5 lg:px-3 py-1.5 rounded-full bg-gradient-to-r from-primary/10 to-fuchsia-500/10 hover:from-primary/20 hover:to-fuchsia-500/20 border border-primary/30 hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-all text-xs lg:text-sm font-semibold text-primary"
                >
                  <LayoutGrid className="w-4 h-4" aria-hidden="true" />
                  <span className="hidden lg:inline">Ferramentas</span>
                </button>
              </PopoverTrigger>
              <PopoverContent
                align="end"
                role="menu"
                aria-label="Ferramentas"
                onOpenAutoFocus={(e) => e.preventDefault()}
                onCloseAutoFocus={(e) => e.preventDefault()}
                onKeyDown={handlePopoverKeyDown}
                onEscapeKeyDown={() => setMoreOpen(false)}
                className="w-[420px] p-3 max-h-[70vh] overflow-y-auto"
              >
                <div className="px-2 pb-2 mb-2 border-b border-border/50">
                  <div
                    id="tools-popover-title"
                    className="text-[10px] tracking-[0.25em] font-bold text-muted-foreground"
                  >
                    FERRAMENTAS
                  </div>
                  <div className="text-xs text-muted-foreground/70 mt-0.5">
                    Tudo que você precisa, num só lugar
                  </div>
                </div>
                <div className="relative mb-3 px-1">
                  <Search
                    aria-hidden="true"
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground"
                  />
                  <input
                    ref={toolsSearchRef}
                    type="text"
                    value={toolQuery}
                    onChange={(e) => setToolQuery(e.target.value)}
                    onKeyDown={handleSearchKeyDown}
                    placeholder="Buscar (ex: IA, Simulados, Ranking)"
                    aria-label="Buscar ferramentas"
                    aria-controls="tools-popover-list"
                    className="w-full h-9 pl-8 pr-3 text-xs rounded-lg bg-muted/60 border border-border/50 focus:border-primary/50 focus:outline-none focus:ring-2 focus:ring-primary/20 placeholder:text-muted-foreground/70"
                  />
                </div>
                {toolQuery.trim() && (
                  <div
                    role="listbox"
                    aria-label="Sugestões"
                    className="mb-3 rounded-lg border border-border/50 bg-muted/30 overflow-hidden"
                  >
                    {desktopCats.flatMap((c) => c.items).slice(0, 5).length === 0 ? (
                      <div className="text-xs text-muted-foreground px-3 py-2">Sem sugestões</div>
                    ) : (
                      desktopCats
                        .flatMap((c) => c.items)
                        .slice(0, 5)
                        .map((item) => (
                          <Link
                            key={`sg-${item.to}`}
                            to={item.to}
                            role="option"
                            onClick={() => {
                              setMoreOpen(false);
                              setToolQuery("");
                            }}
                            className="flex items-center gap-2 px-3 py-2 text-xs hover:bg-muted focus-visible:bg-muted focus-visible:outline-none transition-colors"
                          >
                            <item.icon className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                            <span className="flex-1 truncate">
                              {highlightMatch(item.label, toolQuery)}
                            </span>
                            {item.badge && (
                              <span
                                aria-hidden="true"
                                className={`text-[8px] font-bold bg-gradient-to-r px-1 py-0.5 rounded-full ${item.badge.className}`}
                              >
                                {item.badge.text}
                              </span>
                            )}
                          </Link>
                        ))
                    )}
                  </div>
                )}
                <div
                  ref={toolsListRef}
                  id="tools-popover-list"
                  className="space-y-3"
                  onKeyDown={handleToolGridKeyDown}
                  role="presentation"
                >
                  {desktopCats.length === 0 ? (
                    <div
                      role="status"
                      aria-live="polite"
                      className="text-center text-xs text-muted-foreground py-6"
                    >
                      Nenhuma ferramenta encontrada para "{toolQuery}"
                    </div>
                  ) : (
                    desktopCats.map((cat) => (
                      <div key={cat.key} role="group" aria-label={cat.label}>
                        <div className="text-[10px] tracking-[0.2em] font-bold text-muted-foreground/80 px-2 mb-1">
                          {cat.label}
                        </div>
                        <div className="grid grid-cols-3 gap-1">
                          {cat.items.map((item) => (
                            <ToolGridItem
                              key={item.to}
                              item={item}
                              query={toolQuery}
                              onClick={() => {
                                setMoreOpen(false);
                                setToolQuery("");
                              }}
                            />
                          ))}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </PopoverContent>
            </Popover>
          )}

          {/* Theme toggle — visível em desktop e mobile */}
          <ThemeToggle />

          {/* Mobile: avatar/profile triggers full Sheet with everything */}
          {user ? (
            <>
              {/* Desktop dropdown */}
              <div className="hidden md:block">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      className="rounded-full ring-2 ring-primary/40 hover:ring-primary transition-all shadow-glow"
                      aria-label="Conta"
                    >
                      <Avatar className="h-9 w-9">
                        <AvatarImage src={user.user_metadata?.avatar_url} alt={user.email ?? ""} />
                        <AvatarFallback className="bg-gradient-cta text-white text-sm font-semibold">
                          {(user.email ?? "U").charAt(0).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56">
                    <DropdownMenuLabel className="truncate">
                      {user.email}
                      {isSuperAdmin && (
                        <span className="ml-2 text-[9px] font-bold uppercase tracking-wider text-[#c9a96e]">
                          Super
                        </span>
                      )}
                    </DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem asChild>
                      <Link to="/perfil" className="cursor-pointer">
                        <User className="w-4 h-4 mr-2" /> Meu Perfil
                      </Link>
                    </DropdownMenuItem>
                    {isAdmin && (
                      <DropdownMenuItem asChild>
                        <Link
                          to="/admin"
                          className="cursor-pointer text-[#c9a96e] focus:text-[#c9a96e]"
                        >
                          <ShieldCheck className="w-4 h-4 mr-2" /> Painel Admin
                        </Link>
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onClick={() => signOut()}
                      className="cursor-pointer text-destructive focus:text-destructive"
                    >
                      <LogOut className="w-4 h-4 mr-2" /> Sair
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>

              {/* Mobile sheet trigger */}
              <Sheet open={mobileSheetOpen} onOpenChange={setMobileSheetOpen}>
                <SheetTrigger asChild>
                  <button
                    ref={sheetTriggerRef}
                    className="md:hidden rounded-full ring-2 ring-primary/40 hover:ring-primary transition-all shadow-glow"
                    aria-label="Menu de perfil e ferramentas"
                    aria-haspopup="dialog"
                    aria-expanded={mobileSheetOpen}
                  >
                    <Avatar className="h-9 w-9">
                      <AvatarImage src={user.user_metadata?.avatar_url} alt={user.email ?? ""} />
                      <AvatarFallback className="bg-gradient-cta text-white text-sm font-semibold">
                        {(user.email ?? "U").charAt(0).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                  </button>
                </SheetTrigger>
                <SheetContent
                  side="right"
                  className="w-[88vw] sm:w-[420px] p-0 flex flex-col"
                  onKeyDown={handleSheetKeyDown}
                  onEscapeKeyDown={() => setMobileSheetOpen(false)}
                  onCloseAutoFocus={(e) => {
                    // Bloqueia o foco automático do Radix; nosso useEffect
                    // restaura o foco ao SheetTrigger garantindo navegação
                    // por teclado consistente.
                    e.preventDefault();
                  }}
                >
                  <SheetHeader className="p-5 border-b border-border/50 text-left">
                    <div className="flex items-center gap-3">
                      <Avatar className="h-11 w-11 ring-2 ring-primary/40">
                        <AvatarImage src={user.user_metadata?.avatar_url} alt={user.email ?? ""} />
                        <AvatarFallback className="bg-gradient-cta text-white text-sm font-semibold">
                          {(user.email ?? "U").charAt(0).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1">
                        <SheetTitle className="text-sm font-semibold truncate">
                          {user.user_metadata?.display_name ?? "Minha conta"}
                        </SheetTitle>
                        <div className="text-xs text-muted-foreground truncate">{user.email}</div>
                      </div>
                    </div>
                    <Link
                      to="/perfil"
                      onClick={close}
                      className="mt-3 flex items-center justify-center gap-2 text-xs font-medium px-3 py-2 rounded-lg bg-muted hover:bg-muted/80 transition-colors"
                    >
                      <User className="w-3.5 h-3.5" /> Ver meu perfil
                    </Link>
                  </SheetHeader>

                  <div className="flex-1 overflow-y-auto p-3">
                    <div
                      id="mobile-primary-title"
                      className="text-[10px] tracking-[0.25em] font-bold text-muted-foreground px-2 mb-2"
                    >
                      PRINCIPAL
                    </div>
                    <div
                      role="menu"
                      aria-labelledby="mobile-primary-title"
                      onKeyDown={handleToolGridKeyDown}
                      className="grid grid-cols-4 gap-1 mb-4"
                    >
                      {primaryItems.map((item) => (
                        <ToolGridItem key={item.to} item={item} onClick={close} />
                      ))}
                    </div>

                    <div
                      id="mobile-tools-title"
                      className="text-[10px] tracking-[0.25em] font-bold text-muted-foreground px-2 mb-2"
                    >
                      FERRAMENTAS
                    </div>
                    <div className="relative mb-3 px-1">
                      <Search
                        aria-hidden="true"
                        className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground"
                      />
                      <input
                        type="text"
                        value={mobileToolQuery}
                        onChange={(e) => setMobileToolQuery(e.target.value)}
                        placeholder="Buscar ferramentas"
                        aria-label="Buscar ferramentas"
                        aria-controls="mobile-tools-list"
                        className="w-full h-9 pl-8 pr-3 text-xs rounded-lg bg-muted/60 border border-border/50 focus:border-primary/50 focus:outline-none focus:ring-2 focus:ring-primary/20 placeholder:text-muted-foreground/70"
                      />
                    </div>
                    {mobileToolQuery.trim() && (
                      <div
                        role="listbox"
                        aria-label="Sugestões"
                        className="mb-3 rounded-lg border border-border/50 bg-muted/30 overflow-hidden"
                      >
                        {mobileCats.flatMap((c) => c.items).slice(0, 5).length === 0 ? (
                          <div className="text-xs text-muted-foreground px-3 py-2">
                            Sem sugestões
                          </div>
                        ) : (
                          mobileCats
                            .flatMap((c) => c.items)
                            .slice(0, 5)
                            .map((item) => (
                              <Link
                                key={`msg-${item.to}`}
                                to={item.to}
                                role="option"
                                onClick={() => {
                                  close();
                                  setMobileToolQuery("");
                                }}
                                className="flex items-center gap-2 px-3 py-2 text-xs hover:bg-muted focus-visible:bg-muted focus-visible:outline-none transition-colors"
                              >
                                <item.icon
                                  className="w-3.5 h-3.5 text-primary"
                                  aria-hidden="true"
                                />
                                <span className="flex-1 truncate">
                                  {highlightMatch(item.label, mobileToolQuery)}
                                </span>
                                {item.badge && (
                                  <span
                                    aria-hidden="true"
                                    className={`text-[8px] font-bold bg-gradient-to-r px-1 py-0.5 rounded-full ${item.badge.className}`}
                                  >
                                    {item.badge.text}
                                  </span>
                                )}
                              </Link>
                            ))
                        )}
                      </div>
                    )}
                    <div
                      id="mobile-tools-list"
                      role="menu"
                      aria-labelledby="mobile-tools-title"
                      onKeyDown={handleToolGridKeyDown}
                      className="space-y-3"
                    >
                      {mobileCats.length === 0 ? (
                        <div
                          role="status"
                          aria-live="polite"
                          className="text-center text-xs text-muted-foreground py-6"
                        >
                          Nada encontrado para "{mobileToolQuery}"
                        </div>
                      ) : (
                        mobileCats.map((cat) => (
                          <div key={cat.key} role="group" aria-label={cat.label}>
                            <div className="text-[10px] tracking-[0.2em] font-bold text-muted-foreground/80 px-2 mb-1">
                              {cat.label}
                            </div>
                            <div className="grid grid-cols-4 gap-1">
                              {cat.items.map((item) => (
                                <ToolGridItem
                                  key={item.to}
                                  item={item}
                                  query={mobileToolQuery}
                                  onClick={() => {
                                    close();
                                    setMobileToolQuery("");
                                  }}
                                />
                              ))}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  <div className="p-3 border-t border-border/50">
                    <Button
                      variant="outline"
                      className="w-full"
                      onClick={() => {
                        signOut();
                        close();
                      }}
                    >
                      <LogOut className="w-4 h-4 mr-2" /> Sair
                    </Button>
                  </div>
                </SheetContent>
              </Sheet>
            </>
          ) : (
            <>
              <Button
                variant="ghost"
                size="sm"
                className="text-foreground hover:bg-transparent hover:text-foreground/80 shrink-0"
                asChild
              >
                <Link to="/auth">Login</Link>
              </Button>
            </>
          )}
        </div>
      </nav>
      <Breadcrumbs />
    </header>
  );
}
