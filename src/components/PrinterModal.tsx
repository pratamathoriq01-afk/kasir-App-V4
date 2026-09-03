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
import { Badge } from "@/components/ui/badge";
import {
  Usb,
  Bluetooth,
  Cpu,
  Printer,
  CheckCircle2,
  XCircle,
  RefreshCw,
  PowerOff,
  Sparkles,
  Info,
} from "lucide-react";
import { printerManager } from "@/lib/printer/printer-manager";

interface PrinterModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function PrinterModal({ isOpen, onClose }: PrinterModalProps) {
  const [status, setStatus] = useState(() => printerManager.getPrinterStatus());
  const [isConnecting, setIsConnecting] = useState<string | null>(null);
  const [testPrintSuccess, setTestPrintSuccess] = useState<string | null>(null);

  const refreshStatus = () => {
    setStatus(printerManager.getPrinterStatus());
  };

  useEffect(() => {
    if (isOpen) {
      refreshStatus();
      const interval = setInterval(refreshStatus, 1500);
      return () => clearInterval(interval);
    }
  }, [isOpen]);

  const handleConnect = async (method: "usb" | "serial" | "bluetooth") => {
    setIsConnecting(method);
    setTestPrintSuccess(null);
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
        setTestPrintSuccess(`Printer berhasil terhubung via ${method.toUpperCase()}! 🎉`);
      }
    } catch (e: any) {
      console.warn("Connection error:", e);
    } finally {
      setIsConnecting(null);
    }
  };

  const handleDisconnect = async () => {
    await printerManager.disconnect();
    refreshStatus();
    setTestPrintSuccess("Koneksi printer diputuskan.");
  };

  const handleTestPrint = async () => {
    setIsConnecting("test");
    setTestPrintSuccess(null);
    try {
      const demoTransaction: any = {
        id: "demo-test",
        orderNumber: "TEST-01",
        customerName: "Tes Printer POS",
        orderType: "dine-in",
        tableNumber: "01",
        subtotal: 15000,
        discountAmount: 0,
        tax: 0,
        total: 15000,
        cashReceived: 15000,
        change: 0,
        createdAt: new Date().toISOString(),
        items: [
          {
            nameSnapshot: "Tes Cetak Thermal 58mm",
            qty: 1,
            priceSnapshot: 15000,
          },
        ],
      };

      const ok = await printerManager.print(demoTransaction, "customer");
      if (ok) {
        setTestPrintSuccess("✅ Berhasil mencetak struk tes ke printer!");
      } else {
        setTestPrintSuccess("⚠️ Gagal mencetak. Pastikan printer terhubung dan kertas terpasang.");
      }
    } catch (err: any) {
      setTestPrintSuccess(`⚠️ Error cetak: ${err.message || "Gagal"}`);
    } finally {
      setIsConnecting(null);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="w-[95vw] sm:max-w-md p-0 overflow-hidden bg-card text-foreground rounded-2xl border border-border shadow-2xl">
        <DialogHeader className="p-4 sm:p-5 bg-slate-900 text-white space-y-1">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-amber-500 text-slate-950 shadow-md">
                <Printer className="w-5 h-5" />
              </div>
              <div>
                <DialogTitle className="text-base sm:text-lg font-black text-white">
                  Koneksi Printer Thermal
                </DialogTitle>
                <DialogDescription className="text-xs text-slate-300">
                  Hubungkan printer kasir 58mm (USB, COM, atau Bluetooth).
                </DialogDescription>
              </div>
            </div>
            <Badge
              className={`text-[10px] font-black px-2.5 py-1 ${
                status.isConnected
                  ? "bg-emerald-500 text-slate-950"
                  : "bg-rose-500/20 text-rose-300 border border-rose-500/40"
              }`}
            >
              {status.isConnected ? `🟢 ${status.activeType} Aktif` : "🔴 Terputus"}
            </Badge>
          </div>
        </DialogHeader>

        <div className="p-4 sm:p-5 space-y-4">
          {testPrintSuccess && (
            <div className="p-3 bg-primary/10 border border-primary/30 rounded-xl text-xs font-semibold text-primary flex items-center justify-between animate-in fade-in">
              <span>{testPrintSuccess}</span>
              <button
                type="button"
                onClick={() => setTestPrintSuccess(null)}
                className="text-muted-foreground hover:text-foreground text-xs font-bold"
              >
                ✕
              </button>
            </div>
          )}

          {/* Connection Cards */}
          <div className="space-y-2.5">
            {/* Bluetooth Option */}
            <div
              className={`p-3.5 rounded-xl border transition-all flex items-center justify-between gap-3 ${
                status.isBt
                  ? "bg-emerald-500/10 border-emerald-500/50 ring-1 ring-emerald-500/30"
                  : "bg-muted/40 border-border hover:border-primary/40"
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`p-2 rounded-xl shrink-0 ${
                    status.isBt ? "bg-emerald-500 text-slate-950" : "bg-indigo-500/15 text-indigo-400"
                  }`}
                >
                  <Bluetooth className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h4 className="font-bold text-xs sm:text-sm text-foreground truncate">
                    Bluetooth Wireless
                  </h4>
                  <p className="text-[11px] text-muted-foreground truncate">
                    {status.isBt ? "Terhubung (Siap cetak struk)" : "Untuk HP / Tablet / Laptop"}
                  </p>
                </div>
              </div>

              <Button
                type="button"
                size="sm"
                variant={status.isBt ? "secondary" : "default"}
                onClick={() => handleConnect("bluetooth")}
                disabled={isConnecting !== null}
                className="h-8 text-xs font-bold rounded-xl shrink-0 cursor-pointer"
              >
                {isConnecting === "bluetooth"
                  ? "Mencari..."
                  : status.isBt
                  ? "Hubungkan Ulang"
                  : "Konek BT"}
              </Button>
            </div>

            {/* WebUSB Option */}
            <div
              className={`p-3.5 rounded-xl border transition-all flex items-center justify-between gap-3 ${
                status.isUsb
                  ? "bg-emerald-500/10 border-emerald-500/50 ring-1 ring-emerald-500/30"
                  : "bg-muted/40 border-border hover:border-primary/40"
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`p-2 rounded-xl shrink-0 ${
                    status.isUsb ? "bg-emerald-500 text-slate-950" : "bg-emerald-500/15 text-emerald-400"
                  }`}
                >
                  <Usb className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h4 className="font-bold text-xs sm:text-sm text-foreground truncate">
                    Kabel USB Thermal
                  </h4>
                  <p className="text-[11px] text-muted-foreground truncate">
                    {status.isUsb ? "Terhubung via WebUSB" : "Kabel USB langsung (PC/Laptop)"}
                  </p>
                </div>
              </div>

              <Button
                type="button"
                size="sm"
                variant={status.isUsb ? "secondary" : "default"}
                onClick={() => handleConnect("usb")}
                disabled={isConnecting !== null}
                className="h-8 text-xs font-bold rounded-xl shrink-0 cursor-pointer"
              >
                {isConnecting === "usb"
                  ? "Menghubungkan..."
                  : status.isUsb
                  ? "Hubungkan Ulang"
                  : "Konek USB"}
              </Button>
            </div>

            {/* Web Serial (COM Port) Option */}
            <div
              className={`p-3.5 rounded-xl border transition-all flex items-center justify-between gap-3 ${
                status.isSerial
                  ? "bg-emerald-500/10 border-emerald-500/50 ring-1 ring-emerald-500/30"
                  : "bg-muted/40 border-border hover:border-primary/40"
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`p-2 rounded-xl shrink-0 ${
                    status.isSerial ? "bg-emerald-500 text-slate-950" : "bg-teal-500/15 text-teal-400"
                  }`}
                >
                  <Cpu className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h4 className="font-bold text-xs sm:text-sm text-foreground truncate">
                    Serial COM Port
                  </h4>
                  <p className="text-[11px] text-muted-foreground truncate">
                    {status.isSerial ? "Terhubung via Serial COM" : "Virtual COM / RS232 Driver"}
                  </p>
                </div>
              </div>

              <Button
                type="button"
                size="sm"
                variant={status.isSerial ? "secondary" : "default"}
                onClick={() => handleConnect("serial")}
                disabled={isConnecting !== null}
                className="h-8 text-xs font-bold rounded-xl shrink-0 cursor-pointer"
              >
                {isConnecting === "serial"
                  ? "Menghubungkan..."
                  : status.isSerial
                  ? "Hubungkan Ulang"
                  : "Konek COM"}
              </Button>
            </div>
          </div>

          {/* Quick Actions Footer */}
          <div className="pt-2 border-t border-border flex items-center justify-between gap-2">
            {status.isConnected ? (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleDisconnect}
                  className="text-destructive hover:bg-destructive/10 text-xs font-bold rounded-xl gap-1.5 cursor-pointer"
                >
                  <PowerOff className="w-3.5 h-3.5" />
                  <span>Putuskan Koneksi</span>
                </Button>

                <Button
                  type="button"
                  size="sm"
                  onClick={handleTestPrint}
                  disabled={isConnecting !== null}
                  className="bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-extrabold rounded-xl gap-1.5 shadow-md cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>{isConnecting === "test" ? "Mencetak..." : "Tes Cetak Struk"}</span>
                </Button>
              </>
            ) : (
              <div className="w-full flex items-center justify-between text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <Info className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                  Nyalakan printer &amp; pilih salah satu metode di atas.
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={onClose}
                  className="text-xs font-bold rounded-xl cursor-pointer"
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
