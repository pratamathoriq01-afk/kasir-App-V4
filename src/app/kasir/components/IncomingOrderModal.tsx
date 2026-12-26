"use client";

import { Transaction } from "@/types";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { BellRing, Printer, UtensilsCrossed } from "lucide-react";

interface IncomingOrderModalProps {
  transaction: Transaction | null;
  isOpen: boolean;
  onClose: () => void;
  onPrintAndProcess: (trx: Transaction) => void;
}

export default function IncomingOrderModal({
  transaction,
  isOpen,
  onClose,
  onPrintAndProcess,
}: IncomingOrderModalProps) {
  if (!isOpen || !transaction) return null;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md w-[92vw] sm:w-full p-0 overflow-hidden border border-border-warm shadow-ambient-lg rounded-3xl bg-surface-card">
        <div className="bg-[#181412] px-5 py-4 text-white flex items-center gap-3 border-b border-[#2A2420]">
          <div className="w-10 h-10 bg-brand-500 text-white rounded-xl flex items-center justify-center shrink-0">
            <BellRing className="w-5 h-5" strokeWidth={2} />
          </div>
          <div>
            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-gold-500/20 text-gold-100 border border-gold-500/30">
              Pesanan Menu Digital Baru
            </span>
            <DialogTitle className="font-heading text-base font-bold text-white mt-0.5">
              Order #{transaction.orderNumber}
            </DialogTitle>
          </div>
        </div>

        <div className="p-5 space-y-4 text-xs">
          <div className="bg-surface-muted/70 p-3.5 rounded-2xl border border-border-warm grid grid-cols-2 gap-3">
            <div>
              <span className="text-[10px] font-semibold text-ink-muted uppercase tracking-wider block">
                Pelanggan
              </span>
              <span className="font-heading font-bold text-ink-primary text-sm truncate block mt-0.5">
                {transaction.customerName || "Pelanggan"}
              </span>
            </div>

            <div>
              <span className="text-[10px] font-semibold text-ink-muted uppercase tracking-wider block">
                Layanan
              </span>
              <span className="font-semibold text-brand-600 text-sm block mt-0.5">
                {transaction.orderType === "dine-in"
                  ? `Dine-In (Meja ${transaction.tableNumber || "-"})`
                  : "Bungkus"}
              </span>
            </div>
          </div>

          <div>
            <span className="text-[11px] font-semibold text-ink-muted uppercase tracking-wider flex items-center gap-1.5 mb-2">
              <UtensilsCrossed className="w-3.5 h-3.5" strokeWidth={1.85} />
              Daftar Pesanan ({transaction.items?.length || 0} Item)
            </span>
            <div className="max-h-48 overflow-y-auto space-y-2 pr-1 divide-y divide-border-warm">
              {transaction.items?.map((item, idx) => (
                <div
                  key={idx}
                  className="pt-2 first:pt-0 flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="px-2 py-0.5 rounded-lg bg-brand-50 text-brand-600 font-bold text-[11px] tabular-nums shrink-0">
                      {item.qty}x
                    </span>
                    <span className="font-semibold text-ink-primary truncate">
                      {item.nameSnapshot}
                    </span>
                  </div>
                  <span className="font-semibold text-ink-primary tabular-nums shrink-0">
                    Rp {(item.priceSnapshot * item.qty).toLocaleString("id-ID")}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-brand-50 dark:bg-brand-500/15 border border-brand-200 dark:border-brand-500/30 p-3.5 rounded-2xl flex items-center justify-between">
            <div>
              <span className="text-[10.5px] font-semibold text-brand-600 dark:text-brand-300 uppercase tracking-wider block">
                Total Tagihan
              </span>
              <span className="text-[11px] text-ink-secondary">
                Sinkronisasi Menu Digital
              </span>
            </div>
            <span className="font-heading text-xl font-extrabold text-brand-600 dark:text-brand-400 tabular-nums">
              Rp {transaction.total.toLocaleString("id-ID")}
            </span>
          </div>

          <div className="pt-1 flex items-center gap-2">
            <Button
              variant="outline"
              onClick={onClose}
              className="flex-1 rounded-xl h-10 text-xs font-semibold border-border-warm cursor-pointer"
            >
              Nanti Dulu
            </Button>

            <Button
              onClick={() => onPrintAndProcess(transaction)}
              className="flex-2 rounded-xl h-10 text-xs font-bold bg-brand-500 hover:bg-brand-600 text-white gap-2 cursor-pointer"
            >
              <Printer className="w-4 h-4" strokeWidth={2} />
              <span>Cetak &amp; Proses</span>
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
