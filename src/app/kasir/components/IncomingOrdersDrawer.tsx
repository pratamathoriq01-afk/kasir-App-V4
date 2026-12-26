"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { Transaction } from "@/types";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import {
  Bell,
  CheckCircle2,
  Clock,
  UtensilsCrossed,
  RefreshCw,
  ShoppingBag,
  ArrowRight,
  Check,
  ChefHat,
  ReceiptText,
} from "lucide-react";
import { printerManager } from "@/lib/printer/printer-manager";
import { toast } from "sonner";

interface IncomingOrdersDrawerProps {
  isOpen: boolean;
  orders: Transaction[];
  onClose: () => void;
  onRefresh: () => void;
  onPrintReceipt: (trx: Transaction) => void;
  onUpdateStatus: (
    trxId: string,
    status: "IN_PROCESSED" | "ORDER_FINISH" | "CANCELLED"
  ) => void;
}

export default function IncomingOrdersDrawer({
  isOpen,
  orders,
  onClose,
  onRefresh,
  onPrintReceipt,
  onUpdateStatus,
}: IncomingOrdersDrawerProps) {
  const [activeTab, setActiveTab] = useState<
    "NEW_ORDER" | "IN_PROCESSED" | "ORDER_FINISH"
  >("NEW_ORDER");
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [printingId, setPrintingId] = useState<string | null>(null);

  const handleDirectPrint = async (
    trx: Transaction,
    mode: "customer" | "kitchen"
  ) => {
    const id = trx.id || trx.orderNumber;
    setPrintingId(`${id}-${mode}`);

    const isConnected = printerManager.isConnected();
    if (!isConnected) {
      toast.warning("Printer thermal offline. Membuka pratinjau nota.");
      onPrintReceipt(trx);
      setPrintingId(null);
      return;
    }

    const label = mode === "kitchen" ? "Nota Dapur" : "Struk Pelanggan";
    toast.info(`Mencetak ${label} #${trx.orderNumber}...`);
    try {
      const success = await printerManager.print(trx, mode);
      if (success) {
        toast.success(`${label} #${trx.orderNumber} berhasil dicetak`);
      } else {
        onPrintReceipt(trx);
      }
    } catch (err) {
      console.warn("Direct thermal print notice:", err);
      onPrintReceipt(trx);
    } finally {
      setPrintingId(null);
    }
  };

  // Preserve strict 3-stage pipeline compatible with Menu Digital V2 DB schema
  const newOrders = orders.filter((o) => {
    const isDigitalUnconfirmed =
      o.orderNotes !== "KASIR_CONFIRMED" &&
      ((o.orderNumber && String(o.orderNumber).startsWith("KDN-")) ||
        Boolean(o.customerEmail) ||
        Boolean(o.customerPhone) ||
        Boolean(o.tableNumber));

    return (
      isDigitalUnconfirmed ||
      !o.orderStatus ||
      o.orderStatus === "NEW_ORDER" ||
      o.orderStatus === "PENDING"
    );
  });

  const inProcessedOrders = orders.filter((o) => {
    return (
      !newOrders.includes(o) &&
      (o.orderStatus === "IN_PROCESSED" ||
        o.orderStatus === "PROCESSED" ||
        o.orderStatus === "COOKING" ||
        o.orderStatus === "ORDER_ACCEPTED")
    );
  });

  const finishedOrders = orders.filter((o) => {
    return (
      !newOrders.includes(o) &&
      !inProcessedOrders.includes(o) &&
      (o.orderStatus === "ORDER_FINISH" ||
        o.orderStatus === "COMPLETED" ||
        o.orderStatus === "DONE" ||
        o.orderStatus === "PAID")
    );
  });

  const filteredOrders =
    activeTab === "NEW_ORDER"
      ? newOrders
      : activeTab === "IN_PROCESSED"
      ? inProcessedOrders
      : finishedOrders;

  const handleActionClick = (
    trx: Transaction,
    targetStatus: "IN_PROCESSED" | "ORDER_FINISH"
  ) => {
    const id = trx.id || trx.orderNumber;
    setProcessingId(id);
    setTimeout(() => {
      onUpdateStatus(id, targetStatus);
      setProcessingId(null);
      if (targetStatus === "IN_PROCESSED") {
        toast.success(`Pesanan ${trx.orderNumber} diteruskan ke dapur`);
        setActiveTab("IN_PROCESSED");
      } else if (targetStatus === "ORDER_FINISH") {
        toast.success(`Pesanan ${trx.orderNumber} selesai & masuk riwayat`);
      }
    }, 200);
  };

  const tabs = [
    { key: "NEW_ORDER" as const, label: "Baru", count: newOrders.length },
    {
      key: "IN_PROCESSED" as const,
      label: "Diproses",
      count: inProcessedOrders.length,
    },
    {
      key: "ORDER_FINISH" as const,
      label: "Selesai",
      count: finishedOrders.length,
    },
  ];

  return (
    <Sheet open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        side="right"
        className="w-full sm:max-w-[440px] p-0 bg-surface-canvas text-ink-primary border-l border-border-warm flex flex-col h-full"
      >
        {/* Header — Espresso Ink */}
        <SheetHeader className="px-5 py-4 bg-[#181412] text-white flex flex-row items-center justify-between space-y-0 shrink-0 border-b border-[#2A2420]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-brand-500 text-white flex items-center justify-center shrink-0 shadow-sm">
              <Bell className="w-5 h-5" strokeWidth={1.85} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-[#A7D0BC]">
                  <span className="w-1.5 h-1.5 rounded-full bg-forest-500 animate-pulse" />
                  Live Sync Menu Digital
                </span>
              </div>
              <SheetTitle className="font-heading text-base font-bold text-white mt-0.5 truncate tabular-nums">
                Antrean Pesanan ({orders.length})
              </SheetTitle>
            </div>
          </div>

          <Button
            variant="ghost"
            size="icon"
            onClick={() => {
              onRefresh();
              toast.info("Menyegarkan antrean pesanan...");
            }}
            className="text-[#B6ADA5] hover:text-white hover:bg-white/10 rounded-xl cursor-pointer mr-6"
            title="Segarkan Data Supabase"
          >
            <RefreshCw className="w-4 h-4" strokeWidth={1.85} />
          </Button>
        </SheetHeader>

        {/* 3-Stage Segmented Tabs */}
        <div className="p-3 bg-surface-card border-b border-border-warm shrink-0">
          <div className="grid grid-cols-3 gap-1 p-1 bg-surface-muted rounded-xl border border-border-warm">
            {tabs.map((tab) => {
              const isSelected = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`relative h-9 px-2 rounded-[10px] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                    isSelected
                      ? "text-white"
                      : "text-ink-secondary hover:text-ink-primary"
                  }`}
                >
                  {isSelected && (
                    <motion.span
                      layoutId="orders-drawer-tab"
                      transition={{
                        type: "spring",
                        stiffness: 450,
                        damping: 35,
                      }}
                      className="absolute inset-0 rounded-[10px] bg-[#181412] dark:bg-brand-500 shadow-xs"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                  <span
                    className={`relative z-10 px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums leading-none ${
                      isSelected
                        ? "bg-white/20 text-white"
                        : tab.key === "NEW_ORDER" && tab.count > 0
                        ? "bg-brand-500 text-white"
                        : "bg-surface-card text-ink-secondary"
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Orders List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {filteredOrders.length === 0 ? (
            <div className="text-center py-14 bg-surface-card rounded-2xl border border-border-warm p-6 shadow-soft-card">
              <div className="w-12 h-12 rounded-2xl bg-surface-muted text-ink-muted flex items-center justify-center mx-auto mb-3">
                <Bell className="w-5 h-5" strokeWidth={1.7} />
              </div>
              <p className="font-heading font-bold text-ink-primary text-sm">
                Belum ada pesanan
              </p>
              <p className="text-xs text-ink-muted mt-1 max-w-xs mx-auto">
                {activeTab === "NEW_ORDER"
                  ? "Pesanan baru dari Menu Digital akan otomatis muncul di sini secara realtime."
                  : activeTab === "IN_PROCESSED"
                  ? "Tidak ada pesanan yang sedang diproses di dapur saat ini."
                  : "Belum ada riwayat pesanan selesai."}
              </p>
            </div>
          ) : (
            filteredOrders.map((trx) => {
              const statusUpper = (trx.orderStatus || "NEW_ORDER").toUpperCase();
              const isNew =
                !trx.orderStatus ||
                statusUpper === "NEW_ORDER" ||
                statusUpper === "PENDING" ||
                statusUpper === "ORDER_ACCEPTED";
              const isProcessed =
                statusUpper === "IN_PROCESSED" ||
                statusUpper === "PROCESSED" ||
                statusUpper === "COOKING";
              const isFinished =
                statusUpper === "ORDER_FINISH" ||
                statusUpper === "COMPLETED" ||
                statusUpper === "PAID" ||
                statusUpper === "DONE";

              const formattedTime = new Date(trx.createdAt).toLocaleTimeString(
                "id-ID",
                {
                  hour: "2-digit",
                  minute: "2-digit",
                }
              );

              const statusPillClass = isNew
                ? "bg-gold-50 text-gold-600 border-gold-200 dark:bg-gold-600/20 dark:text-gold-100 dark:border-gold-500/30"
                : isProcessed
                ? "bg-brand-50 text-brand-600 border-brand-200 dark:bg-brand-500/20 dark:text-brand-200 dark:border-brand-500/30"
                : "bg-forest-50 text-forest-600 border-forest-200 dark:bg-forest-700/20 dark:text-forest-200 dark:border-forest-600/40";

              const statusLabel = isNew
                ? "Menunggu Konfirmasi"
                : isProcessed
                ? "Diproses Dapur"
                : "Selesai";

              return (
                <div
                  key={trx.id}
                  className="bg-surface-card rounded-2xl border border-border-warm shadow-soft-card overflow-hidden transition-all hover:border-brand-200"
                >
                  {/* Card Top Bar */}
                  <div className="px-4 py-3 border-b border-border-warm flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono font-bold text-xs text-ink-primary truncate">
                        {trx.orderNumber}
                      </span>
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-semibold border ${statusPillClass}`}
                      >
                        {statusLabel}
                      </span>
                    </div>

                    <span className="inline-flex items-center gap-1 text-[11px] text-ink-muted tabular-nums shrink-0">
                      <Clock className="w-3 h-3" strokeWidth={1.85} />
                      {formattedTime}
                    </span>
                  </div>

                  {/* Body */}
                  <div className="p-4 space-y-3">
                    {/* Customer Meta */}
                    <div className="grid grid-cols-2 gap-2 p-2.5 rounded-xl bg-surface-muted/70 border border-border-warm/60 text-xs">
                      <div className="min-w-0">
                        <span className="text-[10px] font-medium text-ink-muted block">
                          Pelanggan
                        </span>
                        <span className="font-semibold text-ink-primary truncate block">
                          {trx.customerName || "Pelanggan"}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <span className="text-[10px] font-medium text-ink-muted block">
                          Layanan
                        </span>
                        <span className="font-semibold text-ink-primary inline-flex items-center gap-1">
                          {trx.orderType === "dine-in" ? (
                            <>
                              <UtensilsCrossed
                                className="w-3 h-3 text-brand-500"
                                strokeWidth={2}
                              />
                              Meja {trx.tableNumber || "-"}
                            </>
                          ) : (
                            <>
                              <ShoppingBag
                                className="w-3 h-3 text-brand-500"
                                strokeWidth={2}
                              />
                              Bungkus
                            </>
                          )}
                        </span>
                      </div>
                    </div>

                    {/* Items */}
                    <div className="space-y-1.5 text-xs divide-y divide-border-warm/70 max-h-36 overflow-y-auto pr-1">
                      {trx.items?.map((item, idx) => (
                        <div
                          key={idx}
                          className="pt-1.5 first:pt-0 flex justify-between items-start gap-2"
                        >
                          <div className="min-w-0">
                            <span className="text-ink-primary">
                              <strong className="font-semibold text-brand-600 tabular-nums mr-1.5">
                                {item.qty}x
                              </strong>
                              {item.nameSnapshot}
                            </span>
                            {item.addOnsSnapshot && (
                              <p className="text-[10.5px] text-ink-secondary pl-5 mt-0.5 leading-snug">
                                {item.addOnsSnapshot}
                              </p>
                            )}
                          </div>
                          <span className="font-semibold text-ink-primary tabular-nums shrink-0">
                            Rp{" "}
                            {(item.priceSnapshot * item.qty).toLocaleString(
                              "id-ID"
                            )}
                          </span>
                        </div>
                      ))}
                    </div>

                    {/* Footer Actions */}
                    <div className="pt-3 border-t border-border-warm flex items-center justify-between gap-2">
                      <div>
                        <span className="text-[10px] text-ink-muted block">
                          Total
                        </span>
                        <span className="font-heading text-sm font-bold text-ink-primary tabular-nums">
                          Rp {trx.total.toLocaleString("id-ID")}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={
                            printingId ===
                            `${trx.id || trx.orderNumber}-kitchen`
                          }
                          onClick={() => handleDirectPrint(trx, "kitchen")}
                          className="h-8 text-[11px] font-semibold gap-1 px-2.5 rounded-xl bg-surface-muted border-border-warm text-ink-primary hover:bg-surface-subtle cursor-pointer"
                          title="Cetak Nota Dapur"
                        >
                          {printingId ===
                          `${trx.id || trx.orderNumber}-kitchen` ? (
                            <RefreshCw className="w-3 h-3 animate-spin" />
                          ) : (
                            <ChefHat className="w-3.5 h-3.5" strokeWidth={1.85} />
                          )}
                          <span>Dapur</span>
                        </Button>

                        <Button
                          variant="outline"
                          size="sm"
                          disabled={
                            printingId ===
                            `${trx.id || trx.orderNumber}-customer`
                          }
                          onClick={() => handleDirectPrint(trx, "customer")}
                          className="h-8 text-[11px] font-semibold gap-1 px-2.5 rounded-xl bg-surface-muted border-border-warm text-ink-primary hover:bg-surface-subtle cursor-pointer"
                          title="Cetak Struk Pelanggan"
                        >
                          {printingId ===
                          `${trx.id || trx.orderNumber}-customer` ? (
                            <RefreshCw className="w-3 h-3 animate-spin" />
                          ) : (
                            <ReceiptText
                              className="w-3.5 h-3.5"
                              strokeWidth={1.85}
                            />
                          )}
                          <span>Struk</span>
                        </Button>

                        {isNew && (
                          <Button
                            size="sm"
                            onClick={() =>
                              handleActionClick(trx, "IN_PROCESSED")
                            }
                            disabled={
                              processingId === (trx.id || trx.orderNumber)
                            }
                            className="h-8 font-semibold text-xs gap-1 px-3 rounded-xl cursor-pointer bg-brand-500 hover:bg-brand-600 text-white"
                          >
                            {processingId === (trx.id || trx.orderNumber) ? (
                              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <>
                                <span>Terima</span>
                                <ArrowRight
                                  className="w-3.5 h-3.5"
                                  strokeWidth={2.2}
                                />
                              </>
                            )}
                          </Button>
                        )}

                        {isProcessed && (
                          <Button
                            size="sm"
                            onClick={() =>
                              handleActionClick(trx, "ORDER_FINISH")
                            }
                            className="h-8 font-semibold text-xs gap-1 px-3 rounded-xl cursor-pointer bg-forest-600 hover:bg-forest-700 text-white"
                          >
                            <Check className="w-3.5 h-3.5" strokeWidth={2.2} />
                            <span>Selesai</span>
                          </Button>
                        )}

                        {isFinished && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-forest-50 text-forest-600 border border-forest-200 dark:bg-forest-700/20 dark:text-forest-200">
                            <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={2} />
                            Lunas
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-surface-card border-t border-border-warm flex items-center justify-between text-xs shrink-0">
          <span className="inline-flex items-center gap-2 text-ink-secondary font-medium">
            <span className="w-2 h-2 rounded-full bg-forest-600 animate-pulse" />
            Supabase Realtime Active
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={onClose}
            className="h-8 font-semibold text-xs rounded-xl border-border-warm text-ink-primary hover:bg-surface-muted cursor-pointer"
          >
            Tutup
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
