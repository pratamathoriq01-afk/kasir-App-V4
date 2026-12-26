"use client";

import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";
import { Sun, Moon } from "lucide-react";

const emptySubscribe = () => () => {};

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  if (!mounted) {
    return (
      <div className="w-8 h-8 rounded-xl bg-surface-muted border border-border-warm animate-pulse" />
    );
  }

  const isDark = resolvedTheme === "dark";

  return (
    <button
      type="button"
      onClick={() => setTheme(isDark ? "light" : "dark")}
      className="relative flex items-center justify-center w-8 h-8 rounded-xl bg-surface-muted hover:bg-surface-subtle text-ink-secondary hover:text-ink-primary border border-border-warm transition-all duration-200 active:scale-95 cursor-pointer group"
      title={
        isDark
          ? "Beralih ke Mode Terang (Warm Alabaster)"
          : "Beralih ke Mode Gelap (Warm Espresso)"
      }
    >
      {isDark ? (
        <Sun className="w-4 h-4 stroke-[1.85] text-gold-500 transition-transform group-hover:rotate-45" />
      ) : (
        <Moon className="w-4 h-4 stroke-[1.85] text-ink-secondary transition-transform group-hover:-rotate-12" />
      )}
      <span className="sr-only">Ganti Tema</span>
    </button>
  );
}
