import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { NortaIcon } from "@/components/Logo";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Redefinir senha — Norta Academy" },
      { name: "description", content: "Defina uma nova senha para sua conta." },
    ],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    // Supabase processa o token do hash automaticamente e dispara PASSWORD_RECOVERY
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY" || event === "SIGNED_IN") setReady(true);
    });
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) setReady(true);
    });
    return () => subscription.unsubscribe();
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 6) return toast.error("A senha deve ter no mínimo 6 caracteres.");
    if (password !== confirm) return toast.error("As senhas não conferem.");
    setLoading(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      toast.success("Senha redefinida! Faça login novamente.");
      await supabase.auth.signOut();
      navigate({ to: "/auth" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao redefinir senha.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen">
      <Navbar />
      <main id="main-content">
        <section className="max-w-md mx-auto px-4 py-12">
          <Card className="p-8">
            <div className="flex flex-col items-center mb-6">
              <NortaIcon size={56} imgClassName="!w-12 !h-12 md:!w-14 md:!h-14" />
              <div className="mt-3 font-display tracking-[0.3em] text-[#c9a96e]" style={{ fontWeight: 200 }}>NORTA</div>
            </div>
            <h1 className="text-2xl font-bold text-center mb-1">Redefinir senha</h1>
            <p className="text-sm text-muted-foreground text-center mb-6">
              {ready ? "Escolha uma nova senha segura." : "Validando link de recuperação..."}
            </p>

            <form onSubmit={submit} className="space-y-3">
              <div>
                <Label htmlFor="password">Nova senha</Label>
                <Input id="password" type="password" minLength={6} value={password}
                  onChange={(e) => setPassword(e.target.value)} required disabled={!ready} />
              </div>
              <div>
                <Label htmlFor="confirm">Confirmar nova senha</Label>
                <Input id="confirm" type="password" minLength={6} value={confirm}
                  onChange={(e) => setConfirm(e.target.value)} required disabled={!ready} />
              </div>
              <Button type="submit" disabled={loading || !ready}
                className="w-full bg-gradient-cta shadow-glow h-11">
                {loading ? "Salvando..." : "Redefinir senha"}
              </Button>
            </form>
          </Card>
        </section>
      </main>
      <Footer />
    </div>
  );
}
