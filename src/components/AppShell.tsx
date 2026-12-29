"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import {
  LayoutGrid,
  UtensilsCrossed,
  BarChart3,
  Clock,
  Printer,
  PanelLeftClose,
  PanelLeftOpen,
  WifiOff,
  Sparkles,
  Bell,
  TrendingUp,
} from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";
import BottomNav from "@/components/BottomNav";
import StaffPinGate from "@/components/StaffPinGate";
import StoreOperationalModal from "@/app/menu/components/StoreOperationalModal";
import PrinterModal from "@/components/PrinterModal";
import { printerManager } from "@/lib/printer/printer-manager";
import {
  fetchStoreSettingsFromDB,
  subscribePOSSync,
  DEFAULT_STORE_SETTINGS,
  broadcastPOSSync,
} from "@/lib/data-service";
import { supabase } from "@/lib/supabase";
import { isDemoMode, resetDemoStorage } from "@/lib/demo-mode";
import { StoreSettings } from "@/types";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

const NAV_ITEMS = [
  {
    href: "/kasir",
    label: "Kasir POS",
    subtitle: "Point of Sale & Antrean Pesanan Realtime",
    icon: LayoutGrid,
  },
  {
    href: "/menu",
    label: "Kelola Menu",
    subtitle: "Katalog Produk, Varian Add-On & Margin HPP",
    icon: UtensilsCrossed,
  },
  {
    href: "/laporan",
    label: "Laporan & AI",
    subtitle: "Analitik PSAK 118 (2027), SAK EMKM & AI Copilot",
    icon: BarChart3,
  },
];

function formatClockWib(): string {
  const now = new Date();
  const dateStr = now.toLocaleDateString("id-ID", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
  const timeStr = now.toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
  });
  return `${dateStr} • ${timeStr} WIB`;
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isPosPage = pathname === "/kasir" || pathname === "/";

  const [collapsed, setCollapsed] = useState<boolean>(false);
  const [demoActive, setDemoActive] = useState<boolean>(false);
  const [storeSettings, setStoreSettings] = useState<StoreSettings>(
    DEFAULT_STORE_SETTINGS
  );
  const [isStoreModalOpen, setIsStoreModalOpen] = useState(false);
  const [isPrinterModalOpen, setIsPrinterModalOpen] = useState(false);
  const [currentTime, setCurrentTime] = useState("");
  const [realtimeStatus, setRealtimeStatus] = useState<
    "SUBSCRIBED" | "CONNECTING" | "OFFLINE"
  >("CONNECTING");
  const [onlineOrderBadge, setOnlineOrderBadge] = useState<{
    newCount: number;
    totalCount: number;
  }>({ newCount: 0, totalCount: 0 });
  const [shiftToday, setShiftToday] = useState<{
    count: number;
    revenue: number;
  }>({ count: 0, revenue: 0 });

  const [printerStatus, setPrinterStatus] = useState({
    isUsb: false,
    isSerial: false,
    isBt: false,
    isConnected: false,
    activeType: null as string | null,
    preferred: null as string | null,
  });

  // Restore sidebar preference async (avoids React 19 synchronous setState-in-effect warning)
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      try {
        if (localStorage.getItem("kn_pos_sidebar_collapsed") === "true") {
          setCollapsed(true);
        }
      } catch {
        // ignore
      }
    });
    return () => cancelAnimationFrame(id);
  }, []);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("kn_pos_sidebar_collapsed", String(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  // Clock, Store Settings, Online Orders Count & Realtime Heartbeat
  useEffect(() => {
    let active = true;
    const demo = isDemoMode();
    if (demo) {
      requestAnimationFrame(() => {
        if (active) {
          setDemoActive(true);
          setRealtimeStatus("SUBSCRIBED");
        }
      });
    }
    fetchStoreSettingsFromDB().then((data) => {
      if (active) setStoreSettings(data);
    });

    const clockInit = requestAnimationFrame(() => {
      if (active) setCurrentTime(formatClockWib());
    });
    const clockTimer = setInterval(() => {
      setCurrentTime(formatClockWib());
    }, 1000);

    const unsubscribeSync = subscribePOSSync((type, payload) => {
      if (type === "STORE_SETTINGS_UPDATED" && payload) {
        setStoreSettings(payload as StoreSettings);
      }
    });

    const handleBadgeUpdate = (event: Event) => {
      const detail = (
        event as CustomEvent<{ newCount: number; totalCount: number }>
      ).detail;
      if (detail) {
        setOnlineOrderBadge(detail);
      }
    };
    const handleShiftUpdate = (event: Event) => {
      const detail = (
        event as CustomEvent<{ count: number; revenue: number }>
      ).detail;
      if (detail) {
        setShiftToday(detail);
      }
    };
    window.addEventListener("kn-online-orders-count", handleBadgeUpdate);
    window.addEventListener("kn-shift-today-summary", handleShiftUpdate);

    const statusChannel = demo
      ? null
      : supabase
          .channel("kn_pos_shell_health")
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "StoreSettings" },
            () => {
              fetchStoreSettingsFromDB().then((data) => {
                if (active) setStoreSettings(data);
              });
            }
          )
          .subscribe((status) => {
            if (!active) return;
            if (status === "SUBSCRIBED") {
              setRealtimeStatus("SUBSCRIBED");
            } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
              setRealtimeStatus("OFFLINE");
            } else {
              setRealtimeStatus("CONNECTING");
            }
          });

    return () => {
      active = false;
      cancelAnimationFrame(clockInit);
      clearInterval(clockTimer);
      unsubscribeSync();
      window.removeEventListener("kn-online-orders-count", handleBadgeUpdate);
      window.removeEventListener("kn-shift-today-summary", handleShiftUpdate);
      if (statusChannel) supabase.removeChannel(statusChannel);
    };
  }, []);

  // Printer polling
  useEffect(() => {
    const interval = setInterval(() => {
      setPrinterStatus(printerManager.getPrinterStatus());
    }, 2000);
    return () => clearInterval(interval);
  }, []);

  const activeNav =
    NAV_ITEMS.find((item) => pathname.startsWith(item.href)) || NAV_ITEMS[0];

  const isStoreOpen = storeSettings.isOpen ?? true;
  const openTime = storeSettings.openTime || "08:00";
  const closeTime = storeSettings.closeTime || "22:00";

  return (
    <div
      className={`flex bg-surface-canvas text-ink-primary ${
        isPosPage ? "min-h-screen lg:h-dvh lg:overflow-hidden" : "min-h-screen"
      }`}
    >
      {/* Desktop Left Sidebar — Espresso Ink (#181412) */}
      <aside
        className={`hidden md:flex flex-col shrink-0 bg-[#181412] text-[#FAF8F5] border-r border-[#2A2420] sticky top-0 h-dvh z-40 transition-all duration-200 ease-out select-none ${
          collapsed ? "w-[72px]" : "w-[220px]"
        }`}
      >
        {/* Brand Header */}
        <div
          className={`h-14 flex items-center border-b border-[#2A2420] shrink-0 ${
            collapsed ? "justify-center px-2" : "justify-between px-4"
          }`}
        >
          <Link href="/kasir" className="flex items-center gap-2.5 min-w-0 group">
            <div className="w-8 h-8 rounded-xl overflow-hidden bg-white ring-1 ring-brand-500/40 shrink-0 shadow-sm">
              <Image
                src="/logo.png"
                alt="Kedai Nyamleng"
                width={32}
                height={32}
                className="w-8 h-8 object-cover"
                priority
              />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <span className="font-heading font-bold text-sm tracking-tight text-white block truncate leading-tight">
                  {demoActive ? "ServeCore Demo" : "Kedai Nyamleng"}
                </span>
                <span className="text-[10px] font-medium text-[#A89F97] tracking-wide uppercase block">
                  {demoActive ? "Mode Simulasi POS" : "Enterprise POS"}
                </span>
              </div>
            )}
          </Link>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 py-4 px-2.5 space-y-1.5 overflow-y-auto no-scrollbar">
          {!collapsed && (
            <div className="px-2.5 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#8C837C]">
              Workspace
            </div>
          )}

          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive =
              pathname === item.href || pathname.startsWith(item.href);

            const linkEl = (
              <Link
                key={item.href}
                href={item.href}
                prefetch={true}
                className={`relative flex items-center gap-3 rounded-xl font-medium text-[13px] transition-colors cursor-pointer ${
                  collapsed ? "justify-center h-11 w-11 mx-auto" : "px-3 py-2.5"
                } ${
                  isActive
                    ? "text-white font-semibold"
                    : "text-[#B6ADA5] hover:text-white hover:bg-white/[0.06]"
                }`}
              >
                {isActive && (
                  <motion.div
                    layoutId="sidebar-active-pill"
                    transition={{ type: "spring", stiffness: 450, damping: 35 }}
                    className="absolute inset-0 rounded-xl bg-brand-500 shadow-[0_4px_14px_rgba(200,67,27,0.35)]"
                  />
                )}
                <Icon
                  className={`w-[18px] h-[18px] shrink-0 relative z-10 ${
                    isActive ? "text-white" : "text-[#9C9289]"
                  }`}
                  strokeWidth={1.85}
                />
                {!collapsed && (
                  <span className="relative z-10 truncate">{item.label}</span>
                )}
              </Link>
            );

            if (collapsed) {
              return (
                <Tooltip key={item.href}>
                  <TooltipTrigger asChild>{linkEl}</TooltipTrigger>
                  <TooltipContent
                    side="right"
                    className="bg-[#181412] text-white border border-[#302924] text-xs font-medium"
                  >
                    {item.label}
                  </TooltipContent>
                </Tooltip>
              );
            }

            return linkEl;
          })}
        </nav>

        {/* Bottom Info & Collapse */}
        <div className="p-2.5 border-t border-[#2A2420] space-y-1.5 shrink-0">
          {!collapsed && (
            <div className="px-2.5 py-2 rounded-xl bg-white/[0.04] border border-white/[0.06] mb-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[#9C9289] flex items-center gap-1.5">
                  <Sparkles
                    className="w-3.5 h-3.5 text-gold-500"
                    strokeWidth={1.85}
                  />
                  Suite Sync
                </span>
                <span className="font-semibold text-[#A7D0BC]">v4.2</span>
              </div>
              <p className="text-[10px] text-[#8C837C] mt-0.5 leading-snug">
                Terhubung langsung ke Menu Digital &amp; Supabase Cloud
              </p>
            </div>
          )}

          <button
            type="button"
            onClick={toggleCollapsed}
            className={`w-full flex items-center gap-2.5 rounded-xl text-xs font-medium text-[#A89F97] hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer ${
              collapsed ? "justify-center h-9" : "px-3 h-9"
            }`}
            title={collapsed ? "Perluas Sidebar" : "Ciutkan Sidebar"}
          >
            {collapsed ? (
              <PanelLeftOpen className="w-4 h-4" strokeWidth={1.85} />
            ) : (
              <>
                <PanelLeftClose className="w-4 h-4" strokeWidth={1.85} />
                <span>Ciutkan Menu</span>
              </>
            )}
          </button>
        </div>
      </aside>

      {/* Right Main Column — Strictly Viewport-Locked on Desktop POS */}
      <div
        className={`flex-1 flex flex-col min-w-0 ${
          isPosPage
            ? "min-h-screen lg:min-h-0 lg:h-full lg:overflow-hidden"
            : "min-h-screen"
        }`}
      >
        {/* Compact Enterprise Topbar — 56px */}
        <header className="sticky top-0 z-30 h-14 bg-surface-card/95 backdrop-blur-md border-b border-border-warm px-3 sm:px-5 flex items-center justify-between gap-3 shrink-0 transition-colors">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <Link
              href="/kasir"
              className="md:hidden w-8 h-8 rounded-xl overflow-hidden bg-white border border-border-warm shrink-0"
            >
              <Image
                src="/logo.png"
                alt="Kedai Nyamleng"
                width={32}
                height={32}
                className="w-8 h-8 object-cover"
                priority
              />
            </Link>

            <div className="min-w-0 flex items-center gap-2.5">
              <div className="min-w-0">
                <h1 className="font-heading text-sm sm:text-[15px] font-bold text-ink-primary tracking-tight truncate leading-tight">
                  {activeNav.label}
                </h1>
                <p className="hidden lg:block text-[11px] text-ink-muted truncate leading-tight">
                  {activeNav.subtitle}
                </p>
              </div>

              <div
                className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border shrink-0 ${
                  realtimeStatus === "SUBSCRIBED"
                    ? "bg-forest-50 text-forest-600 border-forest-200 dark:bg-forest-700/20 dark:text-forest-200 dark:border-forest-600/40"
                    : realtimeStatus === "OFFLINE"
                    ? "bg-rose-50 text-rose-600 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800/50"
                    : "bg-gold-50 text-gold-600 border-gold-200 dark:bg-gold-600/15 dark:text-gold-100 dark:border-gold-500/30"
                }`}
                title="Status koneksi WebSocket Supabase Realtime"
              >
                {realtimeStatus === "OFFLINE" ? (
                  <WifiOff className="w-3 h-3" strokeWidth={2} />
                ) : (
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      realtimeStatus === "SUBSCRIBED"
                        ? "bg-forest-600 dark:bg-forest-200 animate-pulse"
                        : "bg-gold-500 animate-pulse"
                    }`}
                  />
                )}
                <span>
                  {realtimeStatus === "SUBSCRIBED"
                    ? "Live Sync"
                    : realtimeStatus === "OFFLINE"
                    ? "Reconnecting"
                    : "Syncing..."}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Live Shift Hari Ini Mini-Ticker (Desktop XL+) */}
            {isPosPage && shiftToday.count > 0 && (
              <Link
                href="/laporan"
                className="hidden 2xl:inline-flex items-center gap-1.5 px-2.5 h-8 rounded-xl bg-forest-50/80 dark:bg-forest-700/20 border border-forest-200/80 dark:border-forest-600/40 text-[11px] font-semibold text-forest-700 dark:text-forest-200 hover:bg-forest-100/70 transition-colors tabular-nums"
                title="Ringkasan shift hari ini — klik untuk buka Laporan & AI"
              >
                <TrendingUp className="w-3.5 h-3.5 text-forest-600 dark:text-forest-200" strokeWidth={2} />
                <span>Shift:</span>
                <span>{shiftToday.count} nota</span>
                <span className="opacity-50">•</span>
                <span>Rp {shiftToday.revenue.toLocaleString("id-ID")}</span>
              </Link>
            )}

            {currentTime && (
              <div className="hidden xl:flex items-center gap-1.5 px-2.5 h-8 rounded-xl bg-surface-muted border border-border-warm text-[11px] font-medium text-ink-secondary tabular-nums">
                <Clock
                  className="w-3.5 h-3.5 text-ink-muted"
                  strokeWidth={1.85}
                />
                <span>{currentTime}</span>
              </div>
            )}

            {/* Quick Online Orders Trigger in Topbar on Tablet/Desktop POS (Mobile uses BottomNav Online tab) */}
            {isPosPage && (
              <button
                type="button"
                onClick={() =>
                  window.dispatchEvent(new CustomEvent("kn-open-online-orders"))
                }
                className={`hidden md:inline-flex items-center gap-1.5 h-8 px-3 rounded-xl text-[11px] font-semibold border transition-all active:scale-95 cursor-pointer ${
                  onlineOrderBadge.newCount > 0
                    ? "bg-brand-500 hover:bg-brand-600 text-white border-brand-600 shadow-[0_4px_14px_rgba(200,67,27,0.28)]"
                    : "bg-surface-muted hover:bg-surface-subtle text-ink-primary border-border-warm"
                }`}
                title="Buka Antrean Pesanan Online Menu Digital"
              >
                <span className="relative flex items-center">
                  <Bell className="w-3.5 h-3.5" strokeWidth={1.9} />
                  {onlineOrderBadge.newCount > 0 && (
                    <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-gold-100 ring-2 ring-brand-500 animate-ping" />
                  )}
                </span>
                <span>Pesanan Online</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums leading-none ${
                    onlineOrderBadge.newCount > 0
                      ? "bg-white text-brand-600"
                      : "bg-surface-card text-ink-secondary"
                  }`}
                >
                  {onlineOrderBadge.newCount > 0
                    ? `${onlineOrderBadge.newCount} Baru`
                    : onlineOrderBadge.totalCount}
                </span>
              </button>
            )}

            {/* Store Open/Close Pill */}
            <button
              type="button"
              onClick={() => setIsStoreModalOpen(true)}
              className={`inline-flex items-center gap-1.5 h-8 px-2.5 sm:px-3 rounded-xl text-[11px] font-semibold border transition-all active:scale-95 cursor-pointer ${
                isStoreOpen
                  ? "bg-forest-50 text-forest-600 border-forest-200 hover:bg-forest-100/70 dark:bg-forest-700/20 dark:text-forest-200 dark:border-forest-600/40"
                  : "bg-rose-50 text-rose-600 border-rose-200 hover:bg-rose-100/70 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800/50"
              }`}
              title="Atur Jam Buka / Tutup Operasional Kedai"
            >
              <span
                className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                  isStoreOpen
                    ? "bg-forest-600 dark:bg-forest-200"
                    : "bg-rose-600"
                }`}
              />
              <span className="hidden sm:inline tabular-nums">
                {isStoreOpen ? `Buka ${openTime}–${closeTime}` : "Kedai Tutup"}
              </span>
              <span className="sm:hidden">{isStoreOpen ? "Buka" : "Tutup"}</span>
            </button>

            {/* Printer Status Pill */}
            <button
              type="button"
              onClick={() => setIsPrinterModalOpen(true)}
              className={`inline-flex items-center gap-1.5 h-8 px-2.5 sm:px-3 rounded-xl text-[11px] font-semibold border transition-all active:scale-95 cursor-pointer ${
                printerStatus.isConnected
                  ? "bg-forest-50 text-forest-600 border-forest-200 hover:bg-forest-100/70 dark:bg-forest-700/20 dark:text-forest-200 dark:border-forest-600/40"
                  : "bg-surface-muted text-ink-secondary border-border-warm hover:bg-surface-subtle hover:text-ink-primary"
              }`}
              title="Pengaturan Koneksi Printer Thermal 58mm"
            >
              <Printer className="w-3.5 h-3.5 shrink-0" strokeWidth={1.85} />
              <span
                className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                  printerStatus.isConnected
                    ? "bg-forest-600 animate-pulse"
                    : "bg-rose-500"
                }`}
              />
              <span className="hidden sm:inline">
                {printerStatus.isConnected
                  ? `${printerStatus.activeType}`
                  : "Printer"}
              </span>
            </button>

            <ThemeToggle />
          </div>
        </header>

        {demoActive && (
          <div className="bg-emerald-950 text-emerald-50 border-b border-emerald-800/70 px-3 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
            <div className="flex items-center gap-2">
              <span className="inline-block w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span className="font-semibold">
                Mode Simulasi Interaktif (Data Fiktif · Built by Strata Labs)
              </span>
              <span className="hidden md:inline text-emerald-200/80">
                — Seluruh transaksi & perubahan tersimpan lokal di browser Anda, aman 100%.
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  resetDemoStorage();
                  broadcastPOSSync("MENU_UPDATED");
                  broadcastPOSSync("TRANSACTION_UPDATED");
                  window.location.reload();
                }}
                className="px-2.5 py-1 rounded-lg bg-emerald-900 hover:bg-emerald-800 border border-emerald-700/70 font-semibold text-[11px] transition-colors cursor-pointer"
              >
                Reset Data Demo
              </button>
            </div>
          </div>
        )}

        {/* Main Viewport Container */}
        <main
          className={
            isPosPage
              ? "flex-1 min-h-0 w-full max-w-[1680px] mx-auto px-3 sm:px-4 py-3 pb-20 md:pb-3 flex flex-col lg:overflow-hidden"
              : "flex-1 w-full max-w-[1600px] mx-auto px-3 sm:px-6 py-4 sm:py-6 pb-24 md:pb-8 flex flex-col min-h-0"
          }
        >
          {children}
        </main>
      </div>

      <BottomNav />
      <StaffPinGate />

      <StoreOperationalModal
        isOpen={isStoreModalOpen}
        onClose={() => setIsStoreModalOpen(false)}
        onSaved={(updated) => setStoreSettings(updated)}
      />

      <PrinterModal
        isOpen={isPrinterModalOpen}
        onClose={() => {
          setIsPrinterModalOpen(false);
          setPrinterStatus(printerManager.getPrinterStatus());
        }}
      />
    </div>
  );
}
