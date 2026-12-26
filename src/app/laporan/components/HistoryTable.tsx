"use client";

import React, { useState } from "react";
import { Transaction } from "@/types";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { ChevronDown, ChevronUp, Trash2, ReceiptText } from "lucide-react";

interface HistoryTableProps {
  transactions: Transaction[];
  onDeleteTransaction: (id: string) => void;
}

export default function HistoryTable({
  transactions,
  onDeleteTransaction,
}: HistoryTableProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const toggleExpand = (id: string) => {
    setExpandedId((prev) => (prev === id ? null : id));
  };

  const getStatusBadge = (status?: string | null) => {
    const s = (status || "ORDER_FINISH").toUpperCase();
    if (s === "CANCELLED") {
      return (
        <span className="inline-flex px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold bg-rose-50 text-rose-600 border border-rose-200">
          Batal
        </span>
      );
    }
    if (s === "NEW_ORDER" || s === "PENDING") {
      return (
        <span className="inline-flex px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold bg-gold-50 text-gold-600 border border-gold-200">
          Pending
        </span>
      );
    }
    if (s === "IN_PROCESSED" || s === "COOKING") {
      return (
        <span className="inline-flex px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold bg-brand-50 text-brand-600 border border-brand-200">
          Diproses
        </span>
      );
    }
    return (
      <span className="inline-flex px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold bg-forest-50 text-forest-600 border border-forest-200 dark:bg-forest-700/20 dark:text-forest-200">
        Lunas
      </span>
    );
  };

  return (
    <div className="bg-surface-card rounded-2xl border border-border-warm shadow-soft-card overflow-hidden">
      <div className="px-5 py-4 border-b border-border-warm flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8.5 h-8.5 bg-surface-muted text-ink-secondary rounded-xl flex items-center justify-center shrink-0">
            <ReceiptText className="w-4 h-4" strokeWidth={1.85} />
          </div>
          <div>
            <h3 className="font-heading font-bold text-ink-primary text-sm">
              Riwayat Transaksi Lengkap
            </h3>
            <p className="text-[11px] text-ink-muted">
              Klik baris detail untuk melihat rincian item &amp; add-on per nota
            </p>
          </div>
        </div>
        <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-surface-muted border border-border-warm text-ink-secondary tabular-nums">
          {transactions.length} Transaksi
        </span>
      </div>

      {/* Mobile Card List View — Zero Horizontal Scroll */}
      <div className="md:hidden divide-y divide-border-warm/70">
        {transactions.length === 0 ? (
          <div className="text-center py-10 text-ink-muted text-xs">
            Belum ada riwayat transaksi pada periode ini.
          </div>
        ) : (
          transactions.map((t) => {
            const isExpanded = expandedId === t.id;
            return (
              <div key={t.id} className="p-3.5 space-y-2.5">
                <div
                  onClick={() => toggleExpand(t.id)}
                  className="flex items-start justify-between gap-2 cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-ink-primary text-xs">
                        {t.orderNumber}
                      </span>
                      {getStatusBadge(t.orderStatus)}
                    </div>
                    <p className="font-semibold text-ink-primary text-xs mt-1 truncate">
                      {t.customerName || "Pelanggan"} •{" "}
                      <span className="font-normal text-ink-muted">
                        {t.orderType === "dine-in"
                          ? `Dine-In${t.tableNumber && t.tableNumber !== "-" ? ` M.${t.tableNumber}` : ""}`
                          : "Bungkus"}
                      </span>
                    </p>
                    <p className="text-[11px] text-ink-muted tabular-nums mt-0.5">
                      {new Date(t.createdAt).toLocaleString("id-ID", {
                        day: "2-digit",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>

                  <div className="text-right shrink-0 tabular-nums">
                    <p className="font-heading font-bold text-ink-primary text-xs">
                      Rp {t.total.toLocaleString("id-ID")}
                    </p>
                    <p className="font-semibold text-forest-600 dark:text-forest-200 text-[11px]">
                      +Rp {t.netProfit.toLocaleString("id-ID")}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    onClick={() => toggleExpand(t.id)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand-600 cursor-pointer"
                  >
                    {isExpanded ? (
                      <>
                        <ChevronUp className="w-3.5 h-3.5" />
                        Sembunyikan rincian
                      </>
                    ) : (
                      <>
                        <ChevronDown className="w-3.5 h-3.5" />
                        Lihat {t.items.length} item
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteTransaction(t.id)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 px-2 py-1 rounded-lg hover:bg-rose-50 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    Hapus
                  </button>
                </div>

                {isExpanded && (
                  <div className="pt-2 space-y-1.5 border-t border-border-warm/60">
                    {t.items.map((item, idx) => (
                      <div
                        key={idx}
                        className="bg-surface-canvas p-2.5 rounded-xl border border-border-warm flex justify-between items-start gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <span className="font-semibold text-ink-primary block">
                            <span className="text-brand-600 tabular-nums mr-1">
                              {item.qty}x
                            </span>
                            {item.nameSnapshot}
                          </span>
                          {item.addOnsSnapshot && (
                            <span className="text-[11px] text-ink-muted block mt-0.5">
                              {item.addOnsSnapshot}
                            </span>
                          )}
                        </div>
                        <span className="font-semibold text-ink-secondary tabular-nums shrink-0">
                          Rp{" "}
                          {(item.qty * item.priceSnapshot).toLocaleString(
                            "id-ID"
                          )}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Desktop Enterprise Data Table */}
      <div className="hidden md:block overflow-x-auto">
        <Table>
          <TableHeader className="bg-surface-muted/80 border-b border-border-warm">
            <TableRow className="hover:bg-transparent">
              <TableHead className="font-semibold text-[11px] uppercase tracking-wider text-ink-muted pl-5">
                Nota &amp; Waktu
              </TableHead>
              <TableHead className="font-semibold text-[11px] uppercase tracking-wider text-ink-muted">
                Pelanggan
              </TableHead>
              <TableHead className="font-semibold text-[11px] uppercase tracking-wider text-ink-muted">
                Layanan
              </TableHead>
              <TableHead className="font-semibold text-[11px] uppercase tracking-wider text-ink-muted">
                Status
              </TableHead>
              <TableHead className="font-semibold text-[11px] uppercase tracking-wider text-ink-muted text-right">
                Omzet Total
              </TableHead>
              <TableHead className="font-semibold text-[11px] uppercase tracking-wider text-ink-muted text-right">
                Laba Bersih
              </TableHead>
              <TableHead className="font-semibold text-[11px] uppercase tracking-wider text-ink-muted text-right pr-5">
                Aksi
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {transactions.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={7}
                  className="text-center py-10 text-ink-muted text-xs"
                >
                  Belum ada riwayat transaksi pada periode ini.
                </TableCell>
              </TableRow>
            ) : (
              transactions.map((t) => {
                const isExpanded = expandedId === t.id;
                return (
                  <React.Fragment key={t.id}>
                    <TableRow className="hover:bg-surface-subtle/40 transition-colors border-b border-border-warm/60">
                      <TableCell className="py-3 pl-5">
                        <span className="font-mono font-bold text-ink-primary text-xs block">
                          {t.orderNumber}
                        </span>
                        <span className="text-[11px] text-ink-muted tabular-nums">
                          {new Date(t.createdAt).toLocaleString("id-ID", {
                            day: "2-digit",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </TableCell>

                      <TableCell className="font-semibold text-ink-primary text-xs">
                        {t.customerName || "Pelanggan"}
                      </TableCell>

                      <TableCell>
                        <span className="inline-flex px-2.5 py-0.5 rounded-lg bg-surface-muted text-ink-secondary text-[11px] font-medium capitalize">
                          {t.orderType === "dine-in"
                            ? `Dine-In${t.tableNumber && t.tableNumber !== "-" ? ` • Meja ${t.tableNumber}` : ""}`
                            : "Bungkus"}
                        </span>
                      </TableCell>

                      <TableCell>{getStatusBadge(t.orderStatus)}</TableCell>

                      <TableCell className="text-right font-heading font-bold text-ink-primary text-xs tabular-nums">
                        Rp {t.total.toLocaleString("id-ID")}
                      </TableCell>

                      <TableCell className="text-right font-bold text-forest-600 dark:text-forest-200 text-xs tabular-nums">
                        +Rp {t.netProfit.toLocaleString("id-ID")}
                      </TableCell>

                      <TableCell className="text-right pr-5">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => toggleExpand(t.id)}
                            className="w-8 h-8 rounded-xl text-ink-muted hover:text-ink-primary hover:bg-surface-muted cursor-pointer"
                            title="Rincian item"
                          >
                            {isExpanded ? (
                              <ChevronUp className="w-4 h-4" strokeWidth={1.85} />
                            ) : (
                              <ChevronDown
                                className="w-4 h-4"
                                strokeWidth={1.85}
                              />
                            )}
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => onDeleteTransaction(t.id)}
                            className="w-8 h-8 rounded-xl text-ink-muted hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                            title="Hapus dari riwayat lokal"
                          >
                            <Trash2 className="w-3.5 h-3.5" strokeWidth={1.85} />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>

                    {isExpanded && (
                      <TableRow className="bg-surface-canvas/80 hover:bg-surface-canvas/80 border-b border-border-warm">
                        <TableCell colSpan={7} className="p-4 pl-6">
                          <div className="space-y-2">
                            <h4 className="font-semibold text-[11px] text-ink-muted uppercase tracking-wider">
                              Rincian Item Nota {t.orderNumber}
                            </h4>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
                              {t.items.map((item, idx) => (
                                <div
                                  key={idx}
                                  className="bg-surface-card p-3 rounded-xl border border-border-warm flex justify-between items-start gap-2"
                                >
                                  <div className="min-w-0">
                                    <span className="font-semibold text-ink-primary block">
                                      <span className="text-brand-600 tabular-nums mr-1">
                                        {item.qty}x
                                      </span>
                                      {item.nameSnapshot}
                                    </span>
                                    {item.addOnsSnapshot && (
                                      <span className="text-[11px] text-ink-muted block mt-0.5">
                                        {item.addOnsSnapshot}
                                      </span>
                                    )}
                                  </div>
                                  <span className="font-semibold text-ink-secondary tabular-nums shrink-0">
                                    Rp{" "}
                                    {(
                                      item.qty * item.priceSnapshot
                                    ).toLocaleString("id-ID")}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        </TableCell>
                      </TableRow>
                    )}
                  </React.Fragment>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
