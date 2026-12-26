"use client";

import { useState, useEffect } from "react";
import { useCartStore } from "@/store/cart-store";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Wallet, CheckCircle2, Banknote } from "lucide-react";

interface PaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirmPayment: () => void;
}

export default function PaymentModal({
  isOpen,
  onClose,
  onConfirmPayment,
}: PaymentModalProps) {
  const {
    getTotal,
    cashReceived,
    setCashReceived,
    getChange,
    customerName,
    setCustomerName,
  } = useCartStore();

  const total = getTotal();
  const change = getChange();
  const [customInput, setCustomInput] = useState<string>(
    cashReceived ? cashReceived.toLocaleString("id-ID") : ""
  );

  useEffect(() => {
    if (!isOpen) return;
    const id = requestAnimationFrame(() => {
      if (cashReceived && cashReceived > 0) {
        setCustomInput(cashReceived.toLocaleString("id-ID"));
      } else {
        setCustomInput("");
      }
    });
    return () => cancelAnimationFrame(id);
  }, [isOpen, cashReceived]);

  const handleCashShortcut = (amount: number) => {
    setCashReceived(amount);
    setCustomInput(amount ? amount.toLocaleString("id-ID") : "");
  };

  const handleInputChange = (val: string) => {
    const raw = val.replace(/\D/g, "");
    const num = Number(raw);
    setCustomInput(num ? num.toLocaleString("id-ID") : "");
    setCashReceived(num);
  };

  const shortcuts = [
    { label: "Uang Pas", value: total },
    { label: "Rp 10.000", value: 10000 },
    { label: "Rp 20.000", value: 20000 },
    { label: "Rp 50.000", value: 50000 },
    { label: "Rp 100.000", value: 100000 },
    { label: "Rp 200.000", value: 200000 },
  ];

  const isSufficient = cashReceived >= total && total > 0;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md p-0 overflow-hidden bg-surface-card text-ink-primary border border-border-warm rounded-3xl shadow-ambient-lg">
        {/* Header */}
        <DialogHeader className="px-5 py-4 bg-[#181412] text-white border-b border-[#2A2420] flex flex-row items-center justify-between space-y-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-brand-500 text-white flex items-center justify-center">
              <Wallet className="w-4.5 h-4.5" strokeWidth={1.85} />
            </div>
            <div>
              <DialogTitle className="font-heading font-bold text-base text-white">
                Pembayaran Tunai
              </DialogTitle>
              <p className="text-[11px] text-[#B6ADA5]">
                Konfirmasi nominal uang diterima dari pelanggan
              </p>
            </div>
          </div>
        </DialogHeader>

        {/* Body */}
        <div className="p-5 space-y-4">
          {/* Customer Name */}
          <div>
            <label className="block text-[11px] font-semibold text-ink-secondary mb-1.5">
              Nama Pelanggan / Meja
            </label>
            <Input
              type="text"
              placeholder="Contoh: Mas Budi / Meja 05"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              className="h-9.5 text-xs font-medium bg-surface-muted/60 border-border-warm rounded-xl"
            />
          </div>

          {/* Total Tagihan Card */}
          <div className="bg-brand-50 dark:bg-brand-500/15 rounded-2xl p-4 border border-brand-200 dark:border-brand-500/30 text-center">
            <span className="text-[11px] font-semibold text-brand-600 dark:text-brand-300 uppercase tracking-wider block">
              Total Tagihan
            </span>
            <span className="font-heading text-3xl font-extrabold text-brand-600 dark:text-brand-400 tabular-nums mt-1 block">
              Rp {total.toLocaleString("id-ID")}
            </span>
          </div>

          {/* Cash Input */}
          <div>
            <label className="block text-[11px] font-semibold text-ink-secondary mb-1.5">
              Nominal Tunai Diterima
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-ink-muted select-none">
                Rp
              </span>
              <Input
                type="text"
                inputMode="numeric"
                placeholder="0"
                value={customInput}
                onChange={(e) => handleInputChange(e.target.value)}
                className="w-full pl-10 pr-4 text-right text-xl font-heading font-bold tabular-nums h-12 bg-surface-card border-border-warm focus:border-brand-500 rounded-xl"
              />
            </div>
          </div>

          {/* Quick Cash Shortcuts */}
          <div>
            <span className="flex items-center gap-1.5 text-[11px] font-semibold text-ink-secondary mb-2">
              <Banknote className="w-3.5 h-3.5 text-ink-muted" strokeWidth={1.85} />
              Nominal Cepat
            </span>
            <div className="grid grid-cols-3 gap-2">
              {shortcuts.map((sc, idx) => {
                const isSelected = cashReceived === sc.value && sc.value > 0;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleCashShortcut(sc.value)}
                    className={`h-9 text-xs font-semibold rounded-xl border transition-all cursor-pointer tabular-nums ${
                      isSelected
                        ? "bg-[#181412] text-white border-[#181412] dark:bg-brand-500 dark:border-brand-500 shadow-xs"
                        : "bg-surface-muted hover:bg-surface-subtle text-ink-primary border-border-warm"
                    }`}
                  >
                    {sc.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Change Display */}
          <div
            className={`rounded-2xl p-3.5 border flex items-center justify-between transition-colors ${
              isSufficient
                ? "bg-forest-50 border-forest-200 dark:bg-forest-700/20 dark:border-forest-600/40"
                : "bg-surface-muted/70 border-border-warm"
            }`}
          >
            <span className="text-xs font-semibold text-ink-secondary">
              Kembalian
            </span>
            <span
              className={`font-heading text-lg font-extrabold tabular-nums ${
                isSufficient
                  ? "text-forest-600 dark:text-forest-200"
                  : "text-ink-muted"
              }`}
            >
              Rp {change.toLocaleString("id-ID")}
            </span>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-4 bg-surface-canvas/70 border-t border-border-warm flex gap-2.5">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            className="flex-1 h-11 font-semibold text-xs rounded-xl border-border-warm text-ink-secondary hover:text-ink-primary cursor-pointer"
          >
            Batal
          </Button>
          <Button
            type="button"
            disabled={!isSufficient}
            onClick={onConfirmPayment}
            className="flex-1 h-11 font-bold text-xs gap-1.5 rounded-xl bg-brand-500 hover:bg-brand-600 text-white shadow-[0_6px_16px_rgba(200,67,27,0.28)] cursor-pointer disabled:opacity-45 disabled:shadow-none"
          >
            <CheckCircle2 className="w-4 h-4" strokeWidth={2} />
            <span>Selesai &amp; Cetak Struk</span>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
