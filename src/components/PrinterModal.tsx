"use client";

import React, { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  Usb,
  Bluetooth,
  Cpu,
  Printer,
  PowerOff,
  Info,
} from "lucide-react";
import { printerManager } from "@/lib/printer/printer-manager";
import { Transaction } from "@/types";
import { toast } from "sonner";

interface PrinterModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function PrinterModal({ isOpen, onClose }: PrinterModalProps) {
  const [status, setStatus] = useState({
    isUsb: false,
    isSerial: false,
    isBt: false,
    isConnected: false,
    activeType: null as string | null,
    preferred: null as string | null,
  });

  const [isConnecting, setIsConnecting] = useState<string | null>(null);

  const refreshStatus = () => {
    setStatus(printerManager.getPrinterStatus());
  };

  useEffect(() => {
    if (!isOpen) return;
    const rafId = requestAnimationFrame(refreshStatus);
    const interval = setInterval(refreshStatus, 1500);
    return () => {
      cancelAnimationFrame(rafId);
      clearInterval(interval);
    };
  }, [isOpen]);

  const handleConnect = async (method: "usb" | "serial" | "bluetooth") => {
    setIsConnecting(method);
    try {
      let ok = false;
      if (method === "usb") {
        ok = await printerManager.connectUSB();
      } else if (method === "serial") {
        ok = await printerManager.connectSerial();
      } else if (method === "bluetooth") {
        ok = await printerManager.connectBluetooth();
      }
      refreshStatus();
      if (ok) {
        toast.success(`Printer terhubung via ${method.toUpperCase()}`);
      }
    } catch (e) {
      console.warn("Connection error:", e);
      toast.error("Gagal menghubungkan ke perangkat printer");
    } finally {
      setIsConnecting(null);
    }
  };

  const handleDisconnect = async () => {
    await printerManager.disconnect();
    refreshStatus();
    toast.info("Koneksi printer diputuskan");
  };

  const handleTestPrint = async () => {
    setIsConnecting("test");
    try {
      const demoTransaction: Transaction = {
        id: "demo-test",
        orderNumber: "TEST-01",
        customerName: "Tes Printer POS",
        orderType: "dine-in",
        tableNumber: "01",
        subtotal: 15000,
        discountType: null,
        discountValue: 0,
        discountAmount: 0,
        tax: 0,
        total: 15000,
        hppTotal: 0,
        netProfit: 15000,
        cashReceived: 15000,
        change: 0,
        createdAt: new Date().toISOString(),
        items: [
          {
            id: "test-item-1",
            menuItemId: "test-menu-1",
            nameSnapshot: "Tes Cetak Thermal 58mm",
            qty: 1,
            priceSnapshot: 15000,
            hppSnapshot: 0,
          },
        ],
      };

      const ok = await printerManager.print(demoTransaction, "customer");
      if (ok) {
        toast.success("Struk tes berhasil dicetak ke printer thermal");
      } else {
        toast.warning("Gagal mencetak. Pastikan printer menyala & kertas terpasang.");
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Gagal mencetak struk tes");
    } finally {
      setIsConnecting(null);
    }
  };

  const methods = [
    {
      key: "bluetooth" as const,
      title: "Bluetooth Wireless",
      desc: status.isBt ? "Terhubung (Siap cetak struk)" : "Untuk HP, Tablet, atau Laptop",
      active: status.isBt,
      icon: Bluetooth,
      cta: "Konek BT",
    },
    {
      key: "usb" as const,
      title: "Kabel USB Thermal",
      desc: status.isUsb ? "Terhubung via WebUSB" : "Kabel USB langsung (PC / Laptop)",
      active: status.isUsb,
      icon: Usb,
      cta: "Konek USB",
    },
    {
      key: "serial" as const,
      title: "Serial COM Port",
      desc: status.isSerial ? "Terhubung via Serial COM" : "Virtual COM / RS232 Driver",
      active: status.isSerial,
      icon: Cpu,
      cta: "Konek COM",
    },
  ];

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="w-[95vw] sm:max-w-md p-0 overflow-hidden bg-surface-card text-ink-primary rounded-3xl border border-border-warm shadow-ambient-lg">
        <DialogHeader className="px-5 py-4 bg-[#181412] text-white border-b border-[#2A2420] space-y-1">
          <div className="flex items-center justify-between pr-6">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-brand-500 text-white flex items-center justify-center shrink-0">
                <Printer className="w-4.5 h-4.5" strokeWidth={1.85} />
              </div>
              <div>
                <DialogTitle className="font-heading text-base font-bold text-white">
                  Printer Thermal 58mm
                </DialogTitle>
                <DialogDescription className="text-xs text-[#B6ADA5]">
                  Hubungkan printer via USB, COM, atau Bluetooth
                </DialogDescription>
              </div>
            </div>

            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-semibold border shrink-0 ${
                status.isConnected
                  ? "bg-forest-600/30 text-[#A7D0BC] border-forest-500/40"
                  : "bg-rose-500/20 text-rose-300 border-rose-500/30"
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  status.isConnected ? "bg-forest-200 animate-pulse" : "bg-rose-400"
                }`}
              />
              {status.isConnected ? `${status.activeType} Aktif` : "Terputus"}
            </span>
          </div>
        </DialogHeader>

        <div className="p-5 space-y-4">
          <div className="space-y-2.5">
            {methods.map((m) => {
              const Icon = m.icon;
              return (
                <div
                  key={m.key}
                  className={`p-3.5 rounded-2xl border transition-all flex items-center justify-between gap-3 ${
                    m.active
                      ? "bg-forest-50 dark:bg-forest-700/20 border-forest-200 dark:border-forest-600/40"
                      : "bg-surface-canvas/60 border-border-warm hover:border-brand-300"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        m.active
                          ? "bg-forest-600 text-white"
                          : "bg-surface-muted text-ink-secondary border border-border-warm"
                      }`}
                    >
                      <Icon className="w-4 h-4" strokeWidth={1.85} />
                    </div>
                    <div className="min-w-0">
                      <h4 className="font-heading font-bold text-xs sm:text-sm text-ink-primary truncate">
                        {m.title}
                      </h4>
                      <p className="text-[11px] text-ink-muted truncate">
                        {m.desc}
                      </p>
                    </div>
                  </div>

                  <Button
                    type="button"
                    size="sm"
                    variant={m.active ? "outline" : "default"}
                    onClick={() => handleConnect(m.key)}
                    disabled={isConnecting !== null}
                    className={`h-8 text-xs font-semibold rounded-xl shrink-0 cursor-pointer ${
                      m.active
                        ? "border-forest-200 text-forest-600 bg-surface-card"
                        : "bg-[#181412] hover:bg-[#2E2723] text-white dark:bg-brand-500 dark:hover:bg-brand-600"
                    }`}
                  >
                    {isConnecting === m.key
                      ? "Mencari..."
                      : m.active
                      ? "Sambung Ulang"
                      : m.cta}
                  </Button>
                </div>
              );
            })}
          </div>

          <div className="pt-3 border-t border-border-warm flex items-center justify-between gap-2">
            {status.isConnected ? (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleDisconnect}
                  className="text-rose-600 hover:bg-rose-50 border-rose-200 text-xs font-semibold rounded-xl gap-1.5 cursor-pointer"
                >
                  <PowerOff className="w-3.5 h-3.5" strokeWidth={1.85} />
                  <span>Putuskan</span>
                </Button>

                <Button
                  type="button"
                  size="sm"
                  onClick={handleTestPrint}
                  disabled={isConnecting !== null}
                  className="bg-brand-500 hover:bg-brand-600 text-white text-xs font-semibold rounded-xl gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" strokeWidth={1.85} />
                  <span>
                    {isConnecting === "test" ? "Mencetak..." : "Tes Cetak Struk"}
                  </span>
                </Button>
              </>
            ) : (
              <div className="w-full flex items-center justify-between text-xs text-ink-muted gap-2">
                <span className="flex items-center gap-1.5">
                  <Info className="w-3.5 h-3.5 text-gold-500 shrink-0" strokeWidth={1.85} />
                  Nyalakan printer lalu pilih metode koneksi.
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={onClose}
                  className="text-xs font-semibold rounded-xl cursor-pointer"
                >
                  Tutup
                </Button>
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
