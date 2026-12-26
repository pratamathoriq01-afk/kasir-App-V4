"use client";

import {
  Banknote,
  TrendingUp,
  Wallet,
  Percent,
  ShieldCheck,
} from "lucide-react";

interface StatsCardsProps {
  totalRevenue: number;
  totalHpp: number;
  netProfit: number;
  totalTax: number;
  transactionCount?: number;
}

export default function StatsCards({
  totalRevenue,
  totalHpp,
  netProfit,
  totalTax,
  transactionCount = 0,
}: StatsCardsProps) {
  const netRevenue = Math.max(0, totalRevenue - totalTax);
  const marginPercentage =
    netRevenue > 0 ? Math.round((netProfit / netRevenue) * 100) : 0;

  return (
    <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
      {/* Omzet Netto */}
      <div className="bg-surface-card p-4 rounded-2xl border border-border-warm shadow-soft-card hover:border-brand-300 transition-colors flex flex-col justify-between gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-ink-muted">
            Omzet Netto
          </span>
          <div className="w-8 h-8 rounded-xl bg-brand-50 dark:bg-brand-500/15 text-brand-500 flex items-center justify-center shrink-0">
            <Banknote className="w-4 h-4" strokeWidth={1.85} />
          </div>
        </div>
        <div>
          <h3 className="font-heading text-lg sm:text-xl font-bold text-ink-primary tabular-nums truncate">
            Rp {netRevenue.toLocaleString("id-ID")}
          </h3>
          <span className="text-[11px] text-ink-muted tabular-nums block truncate mt-0.5">
            {transactionCount} transaksi • Kas Rp{" "}
            {totalRevenue.toLocaleString("id-ID")}
          </span>
        </div>
      </div>

      {/* Total HPP / Modal */}
      <div className="bg-surface-card p-4 rounded-2xl border border-border-warm shadow-soft-card transition-colors flex flex-col justify-between gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-ink-muted">
            Total HPP / Modal
          </span>
          <div className="w-8 h-8 rounded-xl bg-surface-muted text-ink-secondary flex items-center justify-center shrink-0">
            <Wallet className="w-4 h-4" strokeWidth={1.85} />
          </div>
        </div>
        <div>
          <h3 className="font-heading text-lg sm:text-xl font-bold text-ink-primary tabular-nums truncate">
            Rp {totalHpp.toLocaleString("id-ID")}
          </h3>
          <span className="text-[11px] text-ink-muted block truncate mt-0.5">
            Beban pokok bahan baku &amp; porsi
          </span>
        </div>
      </div>

      {/* Laba Bersih SAK EMKM (Highlighted Forest Positive Card) */}
      <div className="bg-forest-50 dark:bg-forest-700/20 p-4 rounded-2xl border border-forest-200 dark:border-forest-600/40 shadow-soft-card transition-colors flex flex-col justify-between gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-forest-700 dark:text-forest-100">
            Laba Bersih SAK EMKM
          </span>
          <div className="w-8 h-8 rounded-xl bg-forest-600 text-white flex items-center justify-center shrink-0 shadow-xs">
            <TrendingUp className="w-4 h-4" strokeWidth={2} />
          </div>
        </div>
        <div>
          <h3 className="font-heading text-lg sm:text-xl font-extrabold text-forest-600 dark:text-forest-100 tabular-nums truncate">
            Rp {netProfit.toLocaleString("id-ID")}
          </h3>
          <span className="text-[11px] text-forest-700/80 dark:text-forest-200/80 font-medium block truncate mt-0.5">
            Omzet Netto dikurangi HPP
          </span>
        </div>
      </div>

      {/* Margin Laba % */}
      <div className="bg-surface-card p-4 rounded-2xl border border-border-warm shadow-soft-card transition-colors flex flex-col justify-between gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-ink-muted">
            Gross Profit Margin
          </span>
          <div className="w-8 h-8 rounded-xl bg-gold-50 dark:bg-gold-600/20 text-gold-600 dark:text-gold-200 flex items-center justify-center shrink-0">
            <Percent className="w-4 h-4" strokeWidth={1.85} />
          </div>
        </div>
        <div>
          <h3 className="font-heading text-lg sm:text-xl font-bold text-ink-primary tabular-nums">
            {marginPercentage}%
          </h3>
          <span className="text-[11px] text-ink-muted block truncate mt-0.5">
            Rasio profitabilitas usaha
          </span>
        </div>
      </div>

      {/* Status Pajak PB1 */}
      <div className="bg-surface-card p-4 rounded-2xl border border-border-warm shadow-soft-card col-span-2 lg:col-span-1 transition-colors flex flex-col justify-between gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-ink-muted">
            Kepatuhan PB1
          </span>
          <div className="w-8 h-8 rounded-xl bg-surface-muted text-ink-secondary flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4 h-4" strokeWidth={1.85} />
          </div>
        </div>
        <div>
          <h3 className="font-heading text-lg sm:text-xl font-bold text-ink-primary tabular-nums truncate">
            {totalTax > 0
              ? `Rp ${totalTax.toLocaleString("id-ID")}`
              : "0% Non-PKP"}
          </h3>
          <span className="text-[11px] text-ink-muted block truncate mt-0.5">
            {totalTax > 0 ? "Riwayat pajak lampau" : "UMKM Bebas Pajak PB1"}
          </span>
        </div>
      </div>
    </div>
  );
}
