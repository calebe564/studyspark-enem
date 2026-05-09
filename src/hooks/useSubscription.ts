import { useEffect, useState } from "react";

const KEY = "be_premium";

export function useSubscription() {
  const [isPremium, setIsPremium] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return localStorage.getItem(KEY) === "true";
  });

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === KEY) setIsPremium(e.newValue === "true");
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const activate = () => {
    localStorage.setItem(KEY, "true");
    setIsPremium(true);
  };
  const deactivate = () => {
    localStorage.setItem(KEY, "false");
    setIsPremium(false);
  };

  return { isPremium, isActive: isPremium, activate, deactivate };
}
