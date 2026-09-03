"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useEffect } from "react";
import { ShoppingCart, UtensilsCrossed, BarChart3, Printer } from "lucide-react";
import { printerManager } from "@/lib/printer/printer-manager";
import PrinterModal from "@/components/PrinterModal";

export default function BottomNav() {
  const pathname = usePathname();
  const [isPrinterModalOpen, setIsPrinterModalOpen] = useState<boolean>(false);
  const [printerStatus, setPrinterStatus] = useState(() => printerManager.getPrinterStatus());

  useEffect(() => {
    const checkPrinter = () => {
      setPrinterStatus(printerManager.getPrinterStatus());
    };
    checkPrinter();
    const interval = setInterval(checkPrinter, 2000);
    return () => clearInterval(interval);
  }, []);

  const navItems = [
    {
      href: "/kasir",
      label: "Kasir",
      icon: ShoppingCart,
    },
    {
      href: "/menu",
      label: "Kelola Menu",
      icon: UtensilsCrossed,
    },
    {
      href: "/laporan",
      label: "Laporan & AI",
      icon: BarChart3,
    },
  ];

  return (
    <>
      <div className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-card/95 backdrop-blur-md border-t border-border shadow-lg transition-colors">
        <div className="flex items-center justify-around h-15 px-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href || pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={true}
                className={`flex flex-col items-center justify-center flex-1 py-1 gap-0.5 text-[11px] font-bold transition-all active:scale-95 cursor-pointer ${
                  isActive
                    ? "text-primary dark:text-primary font-black"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <div
                  className={`p-1.5 rounded-xl transition-all ${
                    isActive
                      ? "bg-primary/10 dark:bg-primary/20 text-primary dark:text-primary shadow-xs"
                      : ""
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <span>{item.label}</span>
              </Link>
            );
          })}

          {/* Quick Printer Trigger on Bottom Bar */}
          <button
            type="button"
            onClick={() => setIsPrinterModalOpen(true)}
            className="flex flex-col items-center justify-center flex-1 py-1 gap-0.5 text-[11px] font-bold text-muted-foreground hover:text-foreground transition-all active:scale-95 cursor-pointer"
          >
            <div className="p-1.5 rounded-xl relative transition-all">
              <Printer className="w-4 h-4 text-amber-500" />
              <span
                className={`absolute top-1 right-1 w-2 h-2 rounded-full ring-2 ring-background ${
                  printerStatus.isConnected ? "bg-emerald-400 animate-pulse" : "bg-rose-500"
                }`}
              />
            </div>
            <span className={printerStatus.isConnected ? "text-emerald-500 font-extrabold" : ""}>
              {printerStatus.isConnected ? printerStatus.activeType : "Printer"}
            </span>
          </button>
        </div>
      </div>

      {/* Universal Printer Modal from Bottom Nav */}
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
