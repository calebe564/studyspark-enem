import { Link } from "@tanstack/react-router";
import {
  GraduationCap,
  Menu,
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
  Map,
  Users,
  Target,
  Workflow,
  Stethoscope,
  Palette,
} from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useAuth } from "@/hooks/useAuth";
import { NotificationBell } from "@/components/NotificationBell";

type MoreItem = {
  to: string;
  label: string;
  icon: typeof LayoutGrid;
  badge?: { text: string; className: string };
};

const moreItems: MoreItem[] = [
  { to: "/performance", label: "Performance", icon: TrendingUp },
  {
    to: "/foco",
    label: "Foco",
    icon: Brain,
    badge: { text: "ZEN", className: "from-indigo-500 to-purple-600 text-white" },
  },
  {
    to: "/sprint-enem",
    label: "Sprint",
    icon: Rocket,
    badge: { text: "30D", className: "from-rose-600 to-orange-500 text-white" },
  },
  {
    to: "/ia",
    label: "IA",
    icon: Sparkles,
    badge: { text: "NEW", className: "from-primary to-fuchsia-500 text-white" },
  },
  { to: "/revisoes", label: "Revisões", icon: RotateCcw },
  {
    to: "/redacao",
    label: "Redação",
    icon: PenSquare,
    badge: { text: "PRO", className: "from-amber-500 to-orange-500 text-white" },
  },
  { to: "/simulados", label: "Simulados", icon: ClipboardList },
  { to: "/ranking", label: "Ranking", icon: Trophy },
  { to: "/conquistas", label: "Conquistas", icon: Award },
  {
    to: "/certificados",
    label: "Certificados",
    icon: BadgeCheck,
    badge: { text: "★", className: "from-amber-400 to-yellow-500 text-black" },
  },
  {
    to: "/recompensas",
    label: "Loja",
    icon: Store,
    badge: { text: "XP", className: "from-amber-500 to-orange-500 text-white" },
  },
  { to: "/roadmap", label: "Roadmap", icon: Map },
  { to: "/comunidade", label: "Comunidade", icon: Users },
  { to: "/metas", label: "Metas", icon: Target },
  {
    to: "/automacoes",
    label: "Automações",
    icon: Workflow,
    badge: { text: "AUTO", className: "from-sky-500 to-fuchsia-500 text-white" },
  },
  { to: "/diagnostico", label: "Diagnóstico", icon: Stethoscope },
  {
    to: "/marca",
    label: "Marca",
    icon: Palette,
    badge: { text: "Be.", className: "from-primary to-fuchsia-500 text-white" },
  },
];

export function Navbar() {
  const [open, setOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const { user, signOut } = useAuth();
  return (
    <header className="sticky top-0 z-50 backdrop-blur-lg bg-background/70 border-b border-border/50">
      <nav className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2 font-display font-bold text-lg">
          <div className="w-9 h-9 rounded-xl bg-gradient-cta flex items-center justify-center shadow-glow">
            <GraduationCap className="w-5 h-5 text-white" />
          </div>
          <span>Bom Estudo <span className="text-gradient">Enem</span></span>
        </Link>
        <div className="hidden md:flex items-center gap-6 text-sm font-medium">
          <Link to="/" className="hover:text-primary transition-colors">Início</Link>
          {user && (
            <>
              <Link to="/dashboard" className="hover:text-primary transition-colors">Dashboard</Link>
              <Link to="/aula" className="hover:text-primary transition-colors">Aula</Link>
              <Link to="/eventos" className="hover:text-primary transition-colors flex items-center gap-1">
                Eventos
                <span className="text-[9px] font-bold bg-rose-500 text-white px-1.5 py-0.5 rounded-full">LIVE</span>
              </Link>
            </>
          )}
        </div>
        <div className="hidden md:flex items-center gap-3">
          <Link to="/busca" className="p-2 hover:bg-muted rounded-lg" aria-label="Buscar">
            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
          </Link>
          {user && <NotificationBell />}
          {user && (
            <Popover open={moreOpen} onOpenChange={setMoreOpen}>
              <PopoverTrigger asChild>
                <button
                  className="p-2 rounded-lg hover:bg-muted transition-colors flex items-center gap-1 text-sm font-medium"
                  aria-label="Mais ferramentas"
                >
                  <LayoutGrid className="w-4 h-4" />
                  <span className="hidden lg:inline">Mais</span>
                </button>
              </PopoverTrigger>
              <PopoverContent
                align="end"
                className="w-[420px] p-3 max-h-[70vh] overflow-y-auto"
              >
                <div className="px-2 pb-2 mb-1 border-b border-border/50">
                  <div className="text-[10px] tracking-[0.25em] font-bold text-muted-foreground">
                    FERRAMENTAS
                  </div>
                  <div className="text-xs text-muted-foreground/70 mt-0.5">
                    Tudo que você precisa, num só lugar
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {moreItems.map((item) => (
                    <Link
                      key={item.to}
                      to={item.to}
                      onClick={() => setMoreOpen(false)}
                      className="group flex flex-col items-center justify-center gap-1.5 px-2 py-3 rounded-lg hover:bg-muted/70 transition-colors text-center"
                    >
                      <div className="w-8 h-8 rounded-lg bg-gradient-cta/10 group-hover:bg-gradient-cta/20 flex items-center justify-center text-primary">
                        <item.icon className="w-4 h-4" />
                      </div>
                      <div className="flex items-center gap-1">
                        <span className="text-[11px] font-medium leading-none">{item.label}</span>
                        {item.badge && (
                          <span className={`text-[8px] font-bold bg-gradient-to-r px-1 py-0.5 rounded-full ${item.badge.className}`}>
                            {item.badge.text}
                          </span>
                        )}
                      </div>
                    </Link>
                  ))}
                </div>
              </PopoverContent>
            </Popover>
          )}
          {user ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="rounded-full ring-2 ring-primary/40 hover:ring-primary transition-all shadow-glow" aria-label="Conta">
                  <Avatar className="h-9 w-9">
                    <AvatarImage src={user.user_metadata?.avatar_url} alt={user.email ?? ""} />
                    <AvatarFallback className="bg-gradient-cta text-white text-sm font-semibold">
                      {(user.email ?? "U").charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel className="truncate">{user.email}</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link to="/perfil" className="cursor-pointer"><User className="w-4 h-4 mr-2" /> Meu Perfil</Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => signOut()} className="cursor-pointer text-destructive focus:text-destructive">
                  <LogOut className="w-4 h-4 mr-2" /> Sair
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <Button variant="ghost" size="sm" asChild><Link to="/auth">Entrar</Link></Button>
          )}
          {!user && (
            <Button size="sm" className="bg-gradient-cta shadow-glow hover:opacity-90" asChild>
              <Link to="/diagnostico">Começar grátis</Link>
            </Button>
          )}
        </div>
        <button className="md:hidden" onClick={() => setOpen(!open)} aria-label="menu">
          <Menu className="w-6 h-6" />
        </button>
      </nav>
      {open && (
        <div className="md:hidden border-t border-border/50 px-4 py-4 flex flex-col gap-3 bg-background max-h-[80vh] overflow-y-auto">
          <Link to="/" onClick={() => setOpen(false)}>Início</Link>
          {user && (
            <>
              <Link to="/dashboard" onClick={() => setOpen(false)}>Dashboard</Link>
              <Link to="/aula" onClick={() => setOpen(false)}>Aula</Link>
              <Link to="/eventos" onClick={() => setOpen(false)}>Eventos ao Vivo</Link>
              <div className="text-[10px] tracking-[0.25em] font-bold text-muted-foreground pt-2">FERRAMENTAS</div>
              {moreItems.map((item) => (
                <Link key={item.to} to={item.to} onClick={() => setOpen(false)} className="flex items-center gap-2">
                  <item.icon className="w-4 h-4 text-primary" /> {item.label}
                  {item.badge && (
                    <span className={`text-[8px] font-bold bg-gradient-to-r px-1 py-0.5 rounded-full ${item.badge.className}`}>
                      {item.badge.text}
                    </span>
                  )}
                </Link>
              ))}
            </>
          )}
          {user ? (
            <Button variant="outline" className="w-full" onClick={() => { signOut(); setOpen(false); }}>Sair</Button>
          ) : (
            <Button variant="outline" className="w-full" asChild><Link to="/auth" onClick={() => setOpen(false)}>Entrar</Link></Button>
          )}
          {!user && (
            <Button className="bg-gradient-cta w-full" asChild><Link to="/diagnostico" onClick={() => setOpen(false)}>Começar grátis</Link></Button>
          )}
        </div>
      )}
    </header>
  );
}
