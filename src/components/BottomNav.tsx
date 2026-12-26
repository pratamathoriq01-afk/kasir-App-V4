"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import { LayoutGrid, UtensilsCrossed, BarChart3, Bell } from "lucide-react";

export default function BottomNav() {
  const pathname = usePathname();
  const router = useRouter();
  const [onlineBadge, setOnlineBadge] = useState<{
    newCount: number;
    totalCount: number;
  }>({ newCount: 0, totalCount: 0 });

  useEffect(() => {
    const handleBadgeUpdate = (event: Event) => {
      const detail = (
        event as CustomEvent<{ newCount: number; totalCount: number }>
      ).detail;
      if (detail) {
        setOnlineBadge(detail);
      }
    };
    window.addEventListener("kn-online-orders-count", handleBadgeUpdate);
    return () =>
      window.removeEventListener("kn-online-orders-count", handleBadgeUpdate);
  }, []);

  const handleOpenOnlineOrders = () => {
    if (pathname === "/kasir" || pathname === "/") {
      window.dispatchEvent(new CustomEvent("kn-open-online-orders"));
    } else {
      router.push("/kasir?orders=1");
    }
  };

  const navItems = [
    {
      href: "/kasir",
      label: "Kasir",
      icon: LayoutGrid,
    },
    {
      href: "/menu",
      label: "Menu",
      icon: UtensilsCrossed,
    },
    {
      href: "/laporan",
      label: "Laporan",
      icon: BarChart3,
    },
  ];

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-surface-card/95 backdrop-blur-md border-t border-border-warm shadow-ambient transition-colors pb-[env(safe-area-inset-bottom)]">
      <div className="flex items-center justify-around h-16 px-2">
        {/* Kasir */}
        {navItems.slice(0, 1).map((item) => {
          const Icon = item.icon;
          const isActive =
            pathname === item.href || pathname.startsWith(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              prefetch={true}
              className={`flex flex-col items-center justify-center flex-1 py-1 gap-1 text-[11px] font-semibold transition-all active:scale-95 cursor-pointer ${
                isActive
                  ? "text-brand-600 dark:text-brand-400"
                  : "text-ink-muted hover:text-ink-primary"
              }`}
            >
              <div
                className={`px-3 py-1 rounded-xl transition-all ${
                  isActive
                    ? "bg-brand-50 dark:bg-brand-500/15 text-brand-500"
                    : ""
                }`}
              >
                <Icon
                  className="w-[18px] h-[18px]"
                  strokeWidth={isActive ? 2.1 : 1.85}
                />
              </div>
              <span>{item.label}</span>
            </Link>
          );
        })}

        {/* Dedicated Online Orders Trigger with Live Badge (Replaces duplicate Printer button) */}
        <button
          type="button"
          onClick={handleOpenOnlineOrders}
          className={`flex flex-col items-center justify-center flex-1 py-1 gap-1 text-[11px] font-semibold transition-all active:scale-95 cursor-pointer ${
            onlineBadge.newCount > 0
              ? "text-brand-600 dark:text-brand-400"
              : "text-ink-muted hover:text-ink-primary"
          }`}
        >
          <div
            className={`px-3 py-1 rounded-xl relative transition-all ${
              onlineBadge.newCount > 0
                ? "bg-brand-50 dark:bg-brand-500/15 text-brand-500"
                : ""
            }`}
          >
            <Bell className="w-[18px] h-[18px]" strokeWidth={1.9} />
            {onlineBadge.newCount > 0 && (
              <span className="absolute -top-0.5 right-1 min-w-[16px] h-4 px-1 rounded-full bg-brand-500 text-white text-[9px] font-bold flex items-center justify-center tabular-nums ring-2 ring-surface-card">
                {onlineBadge.newCount}
              </span>
            )}
          </div>
          <span>Online</span>
        </button>

        {/* Menu & Laporan */}
        {navItems.slice(1).map((item) => {
          const Icon = item.icon;
          const isActive =
            pathname === item.href || pathname.startsWith(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              prefetch={true}
              className={`flex flex-col items-center justify-center flex-1 py-1 gap-1 text-[11px] font-semibold transition-all active:scale-95 cursor-pointer ${
                isActive
                  ? "text-brand-600 dark:text-brand-400"
                  : "text-ink-muted hover:text-ink-primary"
              }`}
            >
              <div
                className={`px-3 py-1 rounded-xl transition-all ${
                  isActive
                    ? "bg-brand-50 dark:bg-brand-500/15 text-brand-500"
                    : ""
                }`}
              >
                <Icon
                  className="w-[18px] h-[18px]"
                  strokeWidth={isActive ? 2.1 : 1.85}
                />
              </div>
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
