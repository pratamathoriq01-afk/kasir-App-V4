"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useState, useEffect } from "react";
import { ShoppingCart, ClipboardList, BarChart3, Usb, Bluetooth, Cpu, Clock, Store, Printer } from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { printerManager } from "@/lib/printer/printer-manager";
import {
  fetchStoreSettingsFromDB,
  getStoredStoreSettings,
  subscribePOSSync,
} from "@/lib/data-service";
import { StoreSettings } from "@/types";
import StoreOperationalModal from "@/app/menu/components/StoreOperationalModal";
import PrinterModal from "@/components/PrinterModal";

export default function Navbar() {
  const pathname = usePathname();
  const [printerStatus, setPrinterStatus] = useState(() => printerManager.getPrinterStatus());
  const [isPrinterModalOpen, setIsPrinterModalOpen] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<string>("");

  // Store Operational State
  const [storeSettings, setStoreSettings] = useState<StoreSettings>(() => getStoredStoreSettings());
  const [isStoreModalOpen, setIsStoreModalOpen] = useState<boolean>(false);

  // Live Realtime Clock Effect & Store Settings Sync
  useEffect(() => {
    fetchStoreSettingsFromDB().then((data) => setStoreSettings(data));

    const updateClock = () => {
      const now = new Date();
      const dateStr = now.toLocaleDateString("id-ID", {
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric",
      });
      const timeStr = now.toLocaleTimeString("id-ID", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });
      setCurrentTime(`${dateStr} • ${timeStr} WIB`);
    };

    updateClock();
    const timer = setInterval(updateClock, 1000);

    const unsubscribe = subscribePOSSync((type, payload) => {
      if (type === "STORE_SETTINGS_UPDATED" && payload) {
        setStoreSettings(payload);
      }
    });

    return () => {
      clearInterval(timer);
      unsubscribe();
    };
  }, []);

  // Verified Physical Printer Connection Monitoring (Accurate real status, no false positives)
  useEffect(() => {
    const checkPrinter = () => {
      setPrinterStatus(printerManager.getPrinterStatus());
    };

    checkPrinter();
    const interval = setInterval(checkPrinter, 2000);
    return () => clearInterval(interval);
  }, []);

  const navLinks = [
    {
      href: "/kasir",
      label: "Kasir (POS)",
      icon: ShoppingCart,
    },
    {
      href: "/menu",
      label: "Kelola Menu",
      icon: ClipboardList,
    },
    {
      href: "/laporan",
      label: "Laporan & AI",
      icon: BarChart3,
    },
  ];

  // Calculate current store status
  const isStoreOpen = storeSettings.isOpen ?? true;
  const openTime = storeSettings.openTime || "08:00";
  const closeTime = storeSettings.closeTime || "22:00";

  return (
    <>
      <header className="sticky top-0 z-40 bg-slate-900/95 dark:bg-slate-950/95 backdrop-blur-md text-white shadow-lg shadow-slate-950/10 border-b border-slate-800/80 dark:border-slate-800 transition-colors">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-14 sm:h-16 gap-2">
            {/* Logo & Identity */}
            <div className="flex items-center gap-2 sm:gap-3 min-w-0">
              <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl overflow-hidden shadow-lg shadow-amber-500/20 shrink-0 bg-white ring-2 ring-amber-500/30">
                <Image
                  src="/logo.png"
                  alt="Kedai Nyamleng Logo"
                  width={40}
                  height={40}
                  className="w-8 h-8 sm:w-10 sm:h-10 object-cover"
                  priority
                />
              </div>
              <div className="min-w-0">
                <h1 className="text-xs sm:text-base font-bold tracking-tight text-white flex items-center gap-1.5 sm:gap-2">
                  <span className="truncate max-w-[100px] sm:max-w-none font-extrabold tracking-tight">Kedai Nyamleng</span>
                  <span className="bg-amber-500/20 text-amber-300 text-[9px] sm:text-xs font-bold px-1.5 py-0.2 sm:px-2 sm:py-0.5 rounded-full border border-amber-500/30 shrink-0">
                    POS v4
                  </span>
                  
                  {/* Store Operational Status Indicator Button */}
                  <button
                    type="button"
                    onClick={() => setIsStoreModalOpen(true)}
                    className={`cursor-pointer text-[9px] sm:text-xs font-bold px-2 py-0.5 rounded-full border flex items-center gap-1 transition-all active:scale-95 shrink-0 ${
                      isStoreOpen
                        ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40 hover:bg-emerald-500/30"
                        : "bg-rose-500/20 text-rose-300 border-rose-500/40 hover:bg-rose-500/30 animate-pulse"
                    }`}
                    title="Atur Jam Buka / Tutup Operasional Toko"
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${isStoreOpen ? "bg-emerald-400 animate-pulse" : "bg-rose-400"}`} />
                    <span className="hidden sm:inline">{isStoreOpen ? `Buka (${openTime}-${closeTime})` : "Tutup"}</span>
                    <span className="sm:hidden">{isStoreOpen ? "Buka" : "Tutup"}</span>
                  </button>
                </h1>
                {currentTime && (
                  <div className="hidden sm:flex items-center gap-1 text-[10px] sm:text-[11px] text-amber-400/90 font-mono font-medium truncate">
                    <Clock className="w-3 h-3 text-amber-400 animate-pulse shrink-0" />
                    <span>{currentTime}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Center/Right Section: Hardware Controls, Theme Switcher & Nav */}
            <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
              {/* Universal Printer Hardware Status Button (Always Visible on Mobile & Desktop) */}
              <button
                type="button"
                onClick={() => setIsPrinterModalOpen(true)}
                className={`flex items-center gap-1.5 px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-xl text-xs font-bold transition-all active:scale-95 cursor-pointer border ${
                  printerStatus.isConnected
                    ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40 hover:bg-emerald-500/30 shadow-xs"
                    : "bg-slate-800/90 text-slate-300 border-slate-700 hover:bg-slate-700/80"
                }`}
                title="Status & Pengaturan Printer Thermal Kasir"
              >
                <Printer className="w-3.5 h-3.5 shrink-0 text-amber-400" />
                <span className={`w-2 h-2 rounded-full shrink-0 ${printerStatus.isConnected ? "bg-emerald-400 animate-pulse" : "bg-rose-500"}`} />
                <span className="hidden sm:inline">
                  {printerStatus.isConnected ? `${printerStatus.activeType} Aktif` : "Printer Offline"}
                </span>
                <span className="sm:hidden text-[10.5px]">
                  {printerStatus.isConnected ? printerStatus.activeType : "Printer"}
                </span>
              </button>

              {/* Theme Toggle Button (Light / Dark / System Auto) */}
              <ThemeToggle />

              {/* Navigation Links with Active State (Desktop View) */}
              <nav className="hidden md:flex items-center space-x-1 sm:space-x-1.5">
                {navLinks.map((link) => {
                  const Icon = link.icon;
                  const isActive = pathname === link.href || pathname.startsWith(link.href);

                  return (
                    <Link
                      key={link.href}
                      href={link.href}
                      prefetch={true}
                      className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-bold rounded-xl transition-all duration-150 transform active:scale-95 cursor-pointer select-none ${
                        isActive
                          ? "bg-emerald-700 text-white dark:bg-amber-400 dark:text-slate-950 shadow-md shadow-emerald-900/30 dark:shadow-amber-500/25"
                          : "text-slate-300 hover:text-white hover:bg-slate-800/80 active:bg-slate-800"
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{link.label}</span>
                    </Link>
                  );
                })}
              </nav>
            </div>
          </div>
        </div>
      </header>

      {/* Store Operational Hours Modal */}
      <StoreOperationalModal
        isOpen={isStoreModalOpen}
        onClose={() => setIsStoreModalOpen(false)}
        onSaved={(updated) => setStoreSettings(updated)}
      />

      {/* Universal Printer Hardware Connection Modal */}
      <PrinterModal
        isOpen={isPrinterModalOpen}
        onClose={() => {
          setIsPrinterModalOpen(false);
          setPrinterStatus(printerManager.getPrinterStatus());
        }}
      />
    </>
  );
}
