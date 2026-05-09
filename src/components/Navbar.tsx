import { Link } from "@tanstack/react-router";
import { GraduationCap, Menu, LogOut, User } from "lucide-react";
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
import { useAuth } from "@/hooks/useAuth";
import { NotificationBell } from "@/components/NotificationBell";

export function Navbar() {
  const [open, setOpen] = useState(false);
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
        <div className="hidden md:flex items-center gap-6 text-sm font-medium overflow-x-auto">
          <Link to="/" className="hover:text-primary transition-colors">Início</Link>
          {user && (
            <>
              <Link to="/dashboard" className="hover:text-primary transition-colors">Dashboard</Link>
              <Link to="/aula" className="hover:text-primary transition-colors">Aula</Link>
              <Link to="/performance" className="hover:text-primary transition-colors">Performance</Link>
              <Link to="/foco" className="hover:text-primary transition-colors flex items-center gap-1">Foco <span className="text-[9px] font-bold bg-gradient-to-r from-indigo-500 to-purple-600 text-white px-1.5 py-0.5 rounded-full">ZEN</span></Link>
              <Link to="/sprint-enem" className="hover:text-primary transition-colors flex items-center gap-1">Sprint <span className="text-[9px] font-bold bg-gradient-to-r from-rose-600 to-orange-500 text-white px-1.5 py-0.5 rounded-full">30D</span></Link>
              <Link to="/ia" className="hover:text-primary transition-colors flex items-center gap-1">IA <span className="text-[9px] font-bold bg-gradient-to-r from-primary to-fuchsia-500 text-white px-1.5 py-0.5 rounded-full">NEW</span></Link>
              <Link to="/revisoes" className="hover:text-primary transition-colors">Revisões</Link>
              <Link to="/redacao" className="hover:text-primary transition-colors flex items-center gap-1">Redação <span className="text-[9px] font-bold bg-gradient-to-r from-amber-500 to-orange-500 text-white px-1.5 py-0.5 rounded-full">PRO</span></Link>
              <Link to="/simulados" className="hover:text-primary transition-colors">Simulados</Link>
              <Link to="/ranking" className="hover:text-primary transition-colors">Ranking</Link>
              <Link to="/eventos" className="hover:text-primary transition-colors flex items-center gap-1">Eventos <span className="text-[9px] font-bold bg-rose-500 text-white px-1.5 py-0.5 rounded-full">LIVE</span></Link>
              <Link to="/conquistas" className="hover:text-primary transition-colors">Conquistas</Link>
              <Link to="/certificados" className="hover:text-primary transition-colors flex items-center gap-1">Certificados <span className="text-[9px] font-bold bg-gradient-to-r from-amber-400 to-yellow-500 text-black px-1.5 py-0.5 rounded-full">★</span></Link>
              <Link to="/recompensas" className="hover:text-primary transition-colors flex items-center gap-1">Loja <span className="text-[9px] font-bold bg-gradient-to-r from-amber-500 to-orange-500 text-white px-1.5 py-0.5 rounded-full">XP</span></Link>
              <Link to="/roadmap" className="hover:text-primary transition-colors">Roadmap</Link>
              <Link to="/comunidade" className="hover:text-primary transition-colors">Comunidade</Link>
              <Link to="/metas" className="hover:text-primary transition-colors">Metas</Link>
              <Link to="/automacoes" className="hover:text-primary transition-colors flex items-center gap-1">Automações <span className="text-[9px] font-bold bg-gradient-to-r from-sky-500 to-fuchsia-500 text-white px-1.5 py-0.5 rounded-full">AUTO</span></Link>
              <Link to="/diagnostico" className="hover:text-primary transition-colors">Diagnóstico</Link>
              <Link to="/marca" className="hover:text-primary transition-colors flex items-center gap-1">Marca <span className="text-[9px] font-bold bg-gradient-to-r from-primary to-fuchsia-500 text-white px-1.5 py-0.5 rounded-full">Be.</span></Link>
            </>
          )}
        </div>
        <div className="hidden md:flex items-center gap-3">
          <Link to="/busca" className="p-2 hover:bg-muted rounded-lg" aria-label="Buscar">
            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
          </Link>
          {user && <NotificationBell />}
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
        <div className="md:hidden border-t border-border/50 px-4 py-4 flex flex-col gap-3 bg-background">
          <Link to="/" onClick={() => setOpen(false)}>Início</Link>
          {user && (
            <>
              <Link to="/dashboard" onClick={() => setOpen(false)}>Dashboard</Link>
              <Link to="/performance" onClick={() => setOpen(false)}>Performance</Link>
              <Link to="/aula" onClick={() => setOpen(false)}>Player de Aula</Link>
              <Link to="/foco" onClick={() => setOpen(false)}>Modo Foco</Link>
              <Link to="/sprint-enem" onClick={() => setOpen(false)}>Sprint ENEM 30 dias</Link>
              <Link to="/ia" onClick={() => setOpen(false)}>IA de Estudos</Link>
              <Link to="/revisoes" onClick={() => setOpen(false)}>Revisões</Link>
              <Link to="/redacao" onClick={() => setOpen(false)}>Redação PRO</Link>
              <Link to="/performance" onClick={() => setOpen(false)}>Performance</Link>
              <Link to="/aula" onClick={() => setOpen(false)}>Player de Aula</Link>
              <Link to="/foco" onClick={() => setOpen(false)}>Modo Foco</Link>
              <Link to="/sprint-enem" onClick={() => setOpen(false)}>Sprint ENEM 30 dias</Link>
              <Link to="/ia" onClick={() => setOpen(false)}>IA de Estudos</Link>
              <Link to="/revisoes" onClick={() => setOpen(false)}>Revisões</Link>
              <Link to="/redacao" onClick={() => setOpen(false)}>Redação PRO</Link>
              <Link to="/simulados" onClick={() => setOpen(false)}>Simulados</Link>
              <Link to="/ranking" onClick={() => setOpen(false)}>Ranking</Link>
              <Link to="/eventos" onClick={() => setOpen(false)}>Eventos ao Vivo</Link>
              <Link to="/conquistas" onClick={() => setOpen(false)}>Conquistas</Link>
              <Link to="/certificados" onClick={() => setOpen(false)}>Certificados</Link>
              <Link to="/recompensas" onClick={() => setOpen(false)}>Loja & Recompensas</Link>
              <Link to="/roadmap" onClick={() => setOpen(false)}>Roadmap</Link>
              <Link to="/comunidade" onClick={() => setOpen(false)}>Comunidade</Link>
              
              <Link to="/metas" onClick={() => setOpen(false)}>Metas</Link>
              <Link to="/automacoes" onClick={() => setOpen(false)}>Automações Email & WhatsApp</Link>
              <Link to="/diagnostico" onClick={() => setOpen(false)}>Diagnóstico</Link>
              <Link to="/marca" onClick={() => setOpen(false)}>Identidade da Marca</Link>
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
