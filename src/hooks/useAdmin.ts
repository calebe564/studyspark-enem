import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

export function useAdmin() {
  const { user, loading: authLoading } = useAuth();
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let cancelled = false;
    async function check() {
      if (authLoading) return;
      if (!user) {
        if (!cancelled) {
          setIsAdmin(false);
          setChecking(false);
        }
        return;
      }
      const { data, error } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id)
        .in("role", ["admin", "super_admin"]);
      if (cancelled) return;
      setIsAdmin(!!data && data.length > 0 && !error);
      setChecking(false);
    }
    check();
    return () => { cancelled = true; };
  }, [user, authLoading]);

  return { user, isAdmin, loading: authLoading || checking };
}

export async function logAdminAccess(action: string, status: "success" | "fail" = "success", metadata: Record<string, unknown> = {}) {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    await supabase.from("admin_access_logs").insert({
      user_id: user?.id ?? null,
      email: user?.email ?? (typeof metadata.email === "string" ? metadata.email : null),
      action,
      status,
      user_agent: typeof navigator !== "undefined" ? navigator.userAgent : null,
      metadata: metadata as never,
    });
  } catch {
    /* swallow logging errors */
  }
}
