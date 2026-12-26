"use client";

import React, { useState, useEffect } from "react";
import { Transaction } from "@/types";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { printViaWebUSB } from "@/lib/printer/usb-printer";
import { printViaWebBluetooth } from "@/lib/printer/bluetooth-printer";
import { printViaWebSerial } from "@/lib/printer/serial-printer";
import {
  Printer,
  Check,
  Usb,
  Bluetooth,
  FileText,
  Loader2,
  Cpu,
  Info,
  ChefHat,
} from "lucide-react";

interface ReceiptModalProps {
  transaction: Transaction | null;
  isOpen: boolean;
  onClose: () => void;
}

type PrintMode = "customer" | "kitchen";

export default function ReceiptModal({
  transaction,
  isOpen,
  onClose,
}: ReceiptModalProps) {
  const [activeTab, setActiveTab] = useState<PrintMode>("customer");
  const [isPrinting, setIsPrinting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const id = requestAnimationFrame(() => setIsPrinting(false));
    return () => cancelAnimationFrame(id);
  }, [isOpen]);

  if (!isOpen || !transaction) return null;

  const executePrint = async (
    printFn: (trx: Transaction, mode: PrintMode) => Promise<boolean>,
    label: string
  ) => {
    setIsPrinting(true);
    try {
      const timeoutPromise = new Promise<boolean>((_, reject) =>
        setTimeout(() => reject(new Error("Timeout (15s)")), 15000)
      );
      await Promise.race([printFn(transaction, activeTab), timeoutPromise]);
    } catch (err) {
      console.warn(`Cetak ${label} notice:`, err);
    } finally {
      setIsPrinting(false);
    }
  };

  const handleBrowserPrint = () => {
    window.print();
  };

  const handleUsbPrint = () => executePrint(printViaWebUSB, "USB");
  const handleSerialPrint = () => executePrint(printViaWebSerial, "Serial COM");
  const handleBluetoothPrint = () =>
    executePrint(printViaWebBluetooth, "Bluetooth");

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-lg w-[94vw] sm:w-full p-0 overflow-hidden rounded-3xl border border-border-warm shadow-ambient-lg bg-surface-card">
        {/* Header */}
        <div className="px-5 py-4 bg-[#181412] text-white flex items-center justify-between border-b border-[#2A2420]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-forest-600 text-white flex items-center justify-center shrink-0">
              <Check className="w-5 h-5" strokeWidth={2.5} />
            </div>
            <div>
              <DialogTitle className="font-heading font-bold text-base text-white">
                Transaksi Berhasil
              </DialogTitle>
              <p className="text-xs text-[#B6ADA5] font-mono">
                Nota {transaction.orderNumber}
              </p>
            </div>
          </div>
        </div>

        {/* Mode Selector Tabs */}
        <div className="px-5 pt-3 pb-2 bg-surface-card border-b border-border-warm">
          <Tabs
            value={activeTab}
            onValueChange={(val) => setActiveTab(val as PrintMode)}
            className="w-full"
          >
            <TabsList className="grid grid-cols-2 w-full h-10 p-1 bg-surface-muted rounded-xl border border-border-warm">
              <TabsTrigger
                value="customer"
                className="text-xs font-semibold gap-1.5 rounded-[10px] data-[state=active]:bg-surface-card data-[state=active]:text-ink-primary data-[state=active]:shadow-xs"
              >
                <FileText className="w-3.5 h-3.5 text-brand-500" strokeWidth={1.85} />
                <span>Struk Pelanggan</span>
              </TabsTrigger>
              <TabsTrigger
                value="kitchen"
                className="text-xs font-semibold gap-1.5 rounded-[10px] data-[state=active]:bg-surface-card data-[state=active]:text-ink-primary data-[state=active]:shadow-xs"
              >
                <ChefHat className="w-3.5 h-3.5 text-gold-500" strokeWidth={1.85} />
                <span>Nota Dapur</span>
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        {/* Thermal 58mm Paper Preview */}
        <div className="p-5 bg-surface-canvas flex justify-center overflow-y-auto max-h-[44vh]">
          <div
            id="printable-receipt"
            className="bg-white h-full p-4 sm:p-5 rounded-xl shadow-soft-card border border-border-warm w-[280px] font-mono text-xs text-[#181412] leading-tight select-none"
          >
            {activeTab === "customer" ? (
              <div className="space-y-2">
                <div className="text-center pb-2 border-b border-dashed border-stone-300">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/logo.png"
                    alt="Logo"
                    className="w-14 h-14 object-contain mx-auto mb-1 rounded-lg"
                    onError={(e) => {
                      (e.target as HTMLImageElement).style.display = "none";
                    }}
                  />
                  <p className="text-[9px] text-stone-600 font-semibold px-1 leading-tight">
                    Jl. Laksada Adi Sucipto Gg.14 No 42, Kel. Blimbing, Malang
                  </p>
                  <p className="text-[10px] font-bold text-stone-800 mt-0.5">
                    Telp/WA: 085113661387
                  </p>
                </div>

                <div className="text-[10px] space-y-0.5 border-b border-dashed border-stone-300 pb-2">
                  {[
                    ["Nota", transaction.orderNumber],
                    [
                      "Tgl",
                      new Date(transaction.createdAt as string).toLocaleString(
                        "id-ID"
                      ),
                    ],
                    ["Cust", transaction.customerName || "Pelanggan"],
                    [
                      "Order",
                      transaction.orderType === "dine-in"
                        ? `Dine-In (Meja ${transaction.tableNumber || "-"})`
                        : "Takeaway",
                    ],
                  ].map(([label, value]) => (
                    <div key={label} className="flex justify-between">
                      <span className="text-stone-500">{label}:</span>
                      <span className="font-bold text-right max-w-[60%] truncate">
                        {value}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="py-1 border-b border-dashed border-stone-300 space-y-1.5">
                  {transaction.items.map((item, idx) => (
                    <div key={idx} className="text-[11px]">
                      <div className="font-bold">{item.nameSnapshot}</div>
                      {item.addOnsSnapshot && (
                        <div className="text-[9.5px] text-stone-700 font-semibold pl-1 leading-snug">
                          {item.addOnsSnapshot.split(", ").map((opt, i) => (
                            <span key={i} className="inline-block mr-1.5">
                              • {opt}
                            </span>
                          ))}
                        </div>
                      )}
                      <div className="flex justify-between text-[10px] text-stone-600 tabular-nums">
                        <span>
                          {item.qty}x Rp{" "}
                          {item.priceSnapshot.toLocaleString("id-ID")}
                        </span>
                        <span className="font-bold text-stone-900">
                          Rp{" "}
                          {(item.qty * item.priceSnapshot).toLocaleString(
                            "id-ID"
                          )}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="text-[10px] space-y-0.5 pt-1 tabular-nums">
                  <div className="flex justify-between">
                    <span>Subtotal:</span>
                    <span>
                      Rp {transaction.subtotal.toLocaleString("id-ID")}
                    </span>
                  </div>
                  {transaction.discountAmount > 0 && (
                    <div className="flex justify-between text-stone-700">
                      <span>Diskon:</span>
                      <span>
                        -Rp {transaction.discountAmount.toLocaleString("id-ID")}
                      </span>
                    </div>
                  )}
                  {Boolean(transaction.tax && transaction.tax > 0) && (
                    <div className="flex justify-between">
                      <span>Pajak (PB1):</span>
                      <span>Rp {transaction.tax.toLocaleString("id-ID")}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-xs font-black border-t border-stone-800 pt-1 mt-1">
                    <span>TOTAL:</span>
                    <span>Rp {transaction.total.toLocaleString("id-ID")}</span>
                  </div>
                  <div className="flex justify-between pt-0.5">
                    <span>Tunai:</span>
                    <span>
                      Rp {transaction.cashReceived.toLocaleString("id-ID")}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Kembali:</span>
                    <span>
                      Rp{" "}
                      {(
                        transaction.cashReceived - transaction.total
                      ).toLocaleString("id-ID")}
                    </span>
                  </div>
                </div>

                <div className="text-center pt-3 border-t border-dashed border-stone-300 text-[10px]">
                  <p className="font-bold">Matur Nuwun Sanget!</p>
                  <p className="text-stone-600">Kedai Nyamleng Malang</p>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="text-center pb-2 border-b border-stone-800">
                  <h4 className="font-black text-sm uppercase">NOTA DAPUR</h4>
                  <p className="text-xs font-bold text-stone-700">
                    # {transaction.orderNumber}
                  </p>
                </div>
                <div className="text-[11px] space-y-1">
                  <p>
                    Tipe:{" "}
                    <strong className="uppercase">
                      {transaction.orderType}
                    </strong>
                  </p>
                  <p className="text-[10px] text-stone-500">
                    {new Date(
                      transaction.createdAt as string
                    ).toLocaleTimeString("id-ID")}
                  </p>
                </div>
                <div className="space-y-2 py-2 border-b border-stone-300">
                  {transaction.items.map((item, idx) => (
                    <div
                      key={idx}
                      className="flex flex-col gap-0.5 text-xs font-bold"
                    >
                      <div className="flex items-center gap-2">
                        <span className="w-4 h-4 rounded-xs border-2 border-stone-600 block shrink-0" />
                        <span className="text-brand-600 font-black text-base tabular-nums">
                          {item.qty}x
                        </span>
                        <span className="uppercase">{item.nameSnapshot}</span>
                      </div>
                      {item.addOnsSnapshot && (
                        <div className="text-[10px] text-stone-600 font-bold pl-6 leading-tight space-y-0.5">
                          {item.addOnsSnapshot.split(", ").map((opt, i) => (
                            <div key={i}>+ {opt}</div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
                <div className="text-center text-[10px] text-stone-500 pt-1">
                  <p>Cust: {transaction.customerName || "Pelanggan"}</p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Print Controls */}
        <div className="p-4 sm:p-5 bg-surface-card border-t border-border-warm space-y-3">
          <div className="p-2.5 bg-gold-50 dark:bg-gold-600/15 rounded-xl border border-gold-200 dark:border-gold-500/30 text-[11px] text-ink-secondary leading-snug flex items-center gap-2">
            <Info className="w-4 h-4 text-gold-600 shrink-0" strokeWidth={1.85} />
            <span>
              Pilih port <em>RPP02N / COM</em> sekali di setup awal agar cetak
              thermal USB &amp; Serial berjalan otomatis tanpa dialog.
            </span>
          </div>

          {isPrinting && (
            <div className="flex items-center justify-center gap-2 py-2 text-xs font-semibold text-brand-600 bg-brand-50 rounded-xl border border-brand-200">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Mengirim data ke printer thermal...</span>
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={handleBrowserPrint}
              disabled={isPrinting}
              className="h-13 rounded-xl text-[11px] font-semibold flex flex-col items-center justify-center gap-1 border-border-warm bg-surface-muted/60 hover:bg-surface-subtle text-ink-primary cursor-pointer"
            >
              <Printer className="w-4 h-4 text-forest-600" strokeWidth={1.85} />
              <span>Browser</span>
            </Button>

            <Button
              type="button"
              variant="outline"
              onClick={handleUsbPrint}
              disabled={isPrinting}
              className="h-13 rounded-xl text-[11px] font-semibold flex flex-col items-center justify-center gap-1 border-border-warm bg-surface-muted/60 hover:bg-surface-subtle text-ink-primary cursor-pointer"
            >
              <Usb className="w-4 h-4 text-brand-500" strokeWidth={1.85} />
              <span>USB Thermal</span>
            </Button>

            <Button
              type="button"
              variant="outline"
              onClick={handleSerialPrint}
              disabled={isPrinting}
              className="h-13 rounded-xl text-[11px] font-semibold flex flex-col items-center justify-center gap-1 border-border-warm bg-surface-muted/60 hover:bg-surface-subtle text-ink-primary cursor-pointer"
            >
              <Cpu className="w-4 h-4 text-gold-600" strokeWidth={1.85} />
              <span>Serial COM</span>
            </Button>

            <Button
              type="button"
              variant="outline"
              onClick={handleBluetoothPrint}
              disabled={isPrinting}
              className="h-13 rounded-xl text-[11px] font-semibold flex flex-col items-center justify-center gap-1 border-border-warm bg-surface-muted/60 hover:bg-surface-subtle text-ink-primary cursor-pointer"
            >
              <Bluetooth className="w-4 h-4 text-ink-primary" strokeWidth={1.85} />
              <span>Bluetooth</span>
            </Button>
          </div>

          <Button
            type="button"
            onClick={onClose}
            className="w-full h-11 bg-brand-500 hover:bg-brand-600 text-white font-bold rounded-xl text-xs transition-all shadow-[0_6px_16px_rgba(200,67,27,0.28)] cursor-pointer"
          >
            Selesai &amp; Buat Pesanan Baru
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
