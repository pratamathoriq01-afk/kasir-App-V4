"use client";

import React, { useState, useEffect } from "react";
import { Voucher } from "@/types";
import { fetchActiveVouchersFromDB } from "@/lib/data-service";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import {
  Ticket,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
} from "lucide-react";

interface VoucherPickerModalProps {
  isOpen: boolean;
  subtotal: number;
  onClose: () => void;
  onSelectVoucher: (voucher: Voucher, discountAmount: number) => void;
}

export default function VoucherPickerModal({
  isOpen,
  subtotal,
  onClose,
  onSelectVoucher,
}: VoucherPickerModalProps) {
  const [vouchers, setVouchers] = useState<Voucher[]>([]);
  const [loading, setLoading] = useState<boolean>(false);

  const loadActiveVouchers = async () => {
    setLoading(true);
    try {
      const data = await fetchActiveVouchersFromDB();
      setVouchers(data);
    } catch (err) {
      console.error("Gagal memuat voucher:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    const id = requestAnimationFrame(() => {
      void loadActiveVouchers();
    });
    return () => cancelAnimationFrame(id);
  }, [isOpen]);

  const calculateDiscount = (voucher: Voucher): number => {
    if (voucher.discountType === "percent") {
      let calc = Math.round((subtotal * voucher.discountValue) / 100);
      if (voucher.maxDiscount && calc > voucher.maxDiscount) {
        calc = voucher.maxDiscount;
      }
      return Math.min(calc, subtotal);
    }
    return Math.min(voucher.discountValue, subtotal);
  };

  return (
    <Sheet open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        side="bottom"
        className="rounded-t-3xl max-h-[85vh] p-5 sm:p-6 bg-surface-card text-ink-primary border-t border-border-warm flex flex-col"
      >
        <SheetHeader className="pb-3.5 border-b border-border-warm text-left">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-brand-500 text-white rounded-xl flex items-center justify-center shrink-0">
              <Ticket className="w-5 h-5" strokeWidth={1.85} />
            </div>
            <div>
              <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-forest-600 dark:text-forest-200">
                <Sparkles className="w-3 h-3" strokeWidth={2} />
                Realtime Sync Supabase
              </span>
              <SheetTitle className="font-heading text-lg font-bold text-ink-primary">
                Pilih Voucher Promo
              </SheetTitle>
            </div>
          </div>
        </SheetHeader>

        <div className="mt-3 p-3.5 bg-surface-muted/70 border border-border-warm rounded-2xl flex items-center justify-between shrink-0 text-xs">
          <div>
            <span className="text-ink-muted font-medium block">
              Subtotal Belanja Saat Ini
            </span>
            <span className="font-heading text-sm font-bold text-ink-primary tabular-nums">
              Rp {subtotal.toLocaleString("id-ID")}
            </span>
          </div>
          <span className="px-2.5 py-1 rounded-full text-[10.5px] font-semibold bg-surface-card border border-border-warm text-ink-secondary tabular-nums">
            {vouchers.length} Voucher Aktif
          </span>
        </div>

        <div className="flex-1 overflow-y-auto py-3.5 space-y-2.5 pr-1">
          {loading ? (
            <div className="space-y-2.5">
              {Array.from({ length: 3 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-24 rounded-2xl border border-border-warm skeleton-shimmer"
                />
              ))}
            </div>
          ) : vouchers.length === 0 ? (
            <div className="text-center py-10 bg-surface-canvas rounded-2xl border border-border-warm p-6">
              <Ticket
                className="w-9 h-9 mx-auto mb-2 text-ink-muted/60"
                strokeWidth={1.6}
              />
              <p className="font-heading font-bold text-ink-primary text-sm">
                Belum Ada Voucher Aktif
              </p>
              <p className="text-xs text-ink-muted mt-1">
                Buat voucher promo di halaman Kelola Menu terlebih dahulu.
              </p>
            </div>
          ) : (
            vouchers.map((v) => {
              const isEligible = subtotal >= v.minSubtotal && subtotal > 0;
              const discAmount = calculateDiscount(v);
              const shortfall = v.minSubtotal - subtotal;

              return (
                <div
                  key={v.id}
                  className={`p-4 rounded-2xl border transition-all flex flex-col justify-between gap-3 ${
                    isEligible
                      ? "bg-surface-card border-brand-200 shadow-soft-card hover:border-brand-400"
                      : "bg-surface-canvas/70 border-border-warm opacity-75"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                        <span className="font-mono font-bold text-xs text-brand-600 bg-brand-50 dark:bg-brand-500/15 dark:text-brand-300 px-2.5 py-0.5 rounded-lg border border-brand-200/70">
                          {v.code}
                        </span>
                        {isEligible ? (
                          <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold px-2.5 py-0.5 rounded-full bg-forest-50 text-forest-600 border border-forest-200 dark:bg-forest-700/20 dark:text-forest-200">
                            <CheckCircle2 className="w-3 h-3" strokeWidth={2} />
                            Dapat Digunakan
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold px-2.5 py-0.5 rounded-full bg-gold-50 text-gold-600 border border-gold-200 tabular-nums">
                            <AlertCircle className="w-3 h-3" strokeWidth={2} />
                            Min. Rp {v.minSubtotal.toLocaleString("id-ID")}
                          </span>
                        )}
                      </div>

                      <h3 className="font-heading font-bold text-ink-primary text-sm">
                        {v.title}
                      </h3>
                      <p className="text-xs text-ink-secondary mt-0.5">
                        {v.description}
                      </p>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="text-[10px] font-semibold text-ink-muted block uppercase tracking-wider">
                        Potongan
                      </span>
                      <span className="font-heading text-sm font-bold text-forest-600 dark:text-forest-200 tabular-nums">
                        Rp {discAmount.toLocaleString("id-ID")}
                      </span>
                    </div>
                  </div>

                  <div className="pt-2.5 border-t border-border-warm flex items-center justify-between gap-2 text-xs">
                    <span className="text-[11px] font-medium text-ink-secondary tabular-nums">
                      {!isEligible
                        ? subtotal === 0
                          ? "Tambahkan item ke struk terlebih dahulu"
                          : `Kurang Rp ${shortfall.toLocaleString("id-ID")} lagi`
                        : "Voucher memenuhi syarat pesanan ini"}
                    </span>

                    <Button
                      disabled={!isEligible}
                      size="sm"
                      onClick={() => {
                        onSelectVoucher(v, discAmount);
                        onClose();
                      }}
                      className="h-8 font-semibold text-xs gap-1.5 rounded-xl bg-brand-500 hover:bg-brand-600 text-white cursor-pointer disabled:opacity-40"
                    >
                      <span>Gunakan</span>
                      <ArrowRight className="w-3.5 h-3.5" strokeWidth={2.2} />
                    </Button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="pt-3 border-t border-border-warm flex justify-end shrink-0">
          <Button
            variant="outline"
            onClick={onClose}
            className="h-9 px-5 font-semibold text-xs rounded-xl border-border-warm cursor-pointer"
          >
            Tutup
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
