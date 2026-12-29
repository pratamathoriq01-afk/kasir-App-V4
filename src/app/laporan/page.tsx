"use client";

import { useState, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import { Transaction } from "@/types";
import {
  fetchTransactionsFromDB,
  getStoredTransactions,
  saveTransactions,
  subscribePOSSync,
} from "@/lib/data-service";
import { supabase } from "@/lib/supabase";
import { isDemoMode } from "@/lib/demo-mode";
import { exportTransactionsToPDF } from "@/lib/export/pdf-export";
import StatsCards from "./components/StatsCards";
import SalesTrendChart from "./components/SalesTrendChart";
import CategoryPieChart from "./components/CategoryPieChart";
import TopMenuBarChart from "./components/TopMenuBarChart";
import AiInsightCard from "./components/AiInsightCard";
import MenuPerformanceTable from "./components/MenuPerformanceTable";
import HistoryTable from "./components/HistoryTable";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  FileText,
  RotateCcw,
  Calendar,
  Loader2,
  FileSpreadsheet,
  MoreHorizontal,
  Database,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";

const PERIOD_OPTIONS = [
  { key: "today" as const, label: "Hari Ini" },
  { key: "7days" as const, label: "7 Hari" },
  { key: "month" as const, label: "Bulan Ini" },
  { key: "all" as const, label: "Semua" },
];

export default function LaporanPage() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [periodFilter, setPeriodFilter] = useState<
    "today" | "7days" | "month" | "all"
  >("all");
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [isExportingExcel, setIsExportingExcel] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const loadTransactions = useCallback(async (showSpinner = false) => {
    if (showSpinner) setIsRefreshing(true);
    try {
      const trxs = await fetchTransactionsFromDB();
      setTransactions(trxs);
    } finally {
      if (showSpinner) setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      setTransactions(getStoredTransactions());
      void loadTransactions();
    });

    // Live Supabase Realtime Subscription for Executive Analytics
    const realtimeChannel = isDemoMode()
      ? null
      : supabase
          .channel("laporan_realtime_transactions")
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "Transaction" },
            () => {
              void loadTransactions();
            }
          )
          .subscribe();

    const unsubscribe = subscribePOSSync((type) => {
      if (type === "TRANSACTION_UPDATED") {
        void loadTransactions();
      }
    });

    return () => {
      cancelAnimationFrame(id);
      if (realtimeChannel) supabase.removeChannel(realtimeChannel);
      unsubscribe();
    };
  }, [loadTransactions]);

  const filteredTransactions = transactions.filter((t) => {
    const trxDate = new Date(t.createdAt);
    const now = new Date();

    if (periodFilter === "today") {
      return (
        trxDate.getDate() === now.getDate() &&
        trxDate.getMonth() === now.getMonth() &&
        trxDate.getFullYear() === now.getFullYear()
      );
    }
    if (periodFilter === "7days") {
      const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      return trxDate >= sevenDaysAgo;
    }
    if (periodFilter === "month") {
      return (
        trxDate.getMonth() === now.getMonth() &&
        trxDate.getFullYear() === now.getFullYear()
      );
    }
    return true;
  });

  const getPeriodLabel = () => {
    if (periodFilter === "today") return "Hari Ini";
    if (periodFilter === "7days") return "7 Hari Terakhir";
    if (periodFilter === "month") return "Bulan Ini";
    return "Semua Periode";
  };

  const handleExportPDF = async () => {
    setIsExportingPdf(true);
    try {
      await exportTransactionsToPDF(filteredTransactions, getPeriodLabel());
      toast.success("Laporan PDF berhasil diunduh");
    } catch (err) {
      console.error("PDF export error:", err);
      toast.error(
        "Gagal mengunduh PDF: " +
          (err instanceof Error ? err.message : String(err))
      );
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleExportExcel = async () => {
    setIsExportingExcel(true);
    try {
      const now = new Date();
      if (isDemoMode()) {
        const header = "Nota,Tanggal,Pelanggan,Tipe,Subtotal,Diskon,PB1,Total,HPP,LabaBersih\n";
        const rows = filteredTransactions
          .map((t) =>
            [
              t.orderNumber,
              new Date(t.createdAt).toLocaleString("id-ID"),
              `"${(t.customerName || "Pelanggan").replace(/"/g, '""')}"`,
              t.orderType,
              t.subtotal,
              t.discountAmount,
              t.tax,
              t.total,
              t.hppTotal,
              t.netProfit,
            ].join(",")
          )
          .join("\n");
        const blob = new Blob([header + rows], { type: "text/csv;charset=utf-8;" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = `Laporan_ServeCore_Demo_${now.toISOString().split("T")[0]}.csv`;
        a.click();
        URL.revokeObjectURL(a.href);
        toast.success("Laporan Demo (.csv) berhasil diunduh");
        return;
      }
      let from: string | undefined;
      if (periodFilter === "today") {
        from = now.toISOString().split("T")[0];
      } else if (periodFilter === "7days") {
        from = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
          .toISOString()
          .split("T")[0];
      } else if (periodFilter === "month") {
        from = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
          2,
          "0"
        )}-01`;
      }
      const to = now.toISOString().split("T")[0];

      const url = from
        ? `/api/export/excel?from=${from}&to=${to}`
        : `/api/export/excel`;

      const res = await fetch(url);
      if (!res.ok) throw new Error(await res.text());

      const blob = await res.blob();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `Laporan_Kedai_Nyamleng_${now.toISOString().split("T")[0]}.xlsx`;
      a.click();
      URL.revokeObjectURL(a.href);
      toast.success("Laporan Excel (.xlsx) berhasil diunduh");
    } catch (err) {
      console.error("Excel export error:", err);
      toast.error(
        "Gagal mengunduh Excel: " +
          (err instanceof Error ? err.message : String(err))
      );
    } finally {
      setIsExportingExcel(false);
    }
  };

  const handleLoadDemoData = () => {
    const dayOffset = (d: number, h: number) =>
      new Date(Date.now() - d * 86400000 - h * 3600000).toISOString();
    const demo: Transaction[] = [
      {
        id: `trx-demo-${Date.now()}-1`,
        orderNumber: "ORD-101",
        customerName: "Budi Santoso",
        orderType: "dine-in",
        tableNumber: "02",
        subtotal: 45000,
        discountType: null,
        discountValue: 0,
        discountAmount: 0,
        tax: 0,
        total: 45000,
        hppTotal: 22000,
        netProfit: 23000,
        cashReceived: 50000,
        change: 5000,
        createdAt: dayOffset(0, 0),
        items: [
          {
            id: "i1",
            menuItemId: "m1",
            nameSnapshot: "Ayam Bakar Madu Nyamleng",
            priceSnapshot: 25000,
            hppSnapshot: 12000,
            qty: 1,
          },
          {
            id: "i2",
            menuItemId: "m4",
            nameSnapshot: "Es Teh Manis Jumbo",
            priceSnapshot: 10000,
            hppSnapshot: 4000,
            qty: 2,
          },
        ],
      },
      {
        id: `trx-demo-${Date.now()}-2`,
        orderNumber: "ORD-102",
        customerName: "Siti Rahma",
        orderType: "takeaway",
        tableNumber: "-",
        subtotal: 60000,
        discountType: "percent",
        discountValue: 10,
        discountAmount: 6000,
        tax: 0,
        total: 54000,
        hppTotal: 28000,
        netProfit: 26000,
        cashReceived: 100000,
        change: 46000,
        createdAt: dayOffset(0, 2),
        items: [
          {
            id: "i3",
            menuItemId: "m3",
            nameSnapshot: "Ayam Geprek Sambal Korek",
            priceSnapshot: 28000,
            hppSnapshot: 14000,
            qty: 2,
          },
          {
            id: "i4",
            menuItemId: "m6",
            nameSnapshot: "Kopi Tubruk Malang",
            priceSnapshot: 12000,
            hppSnapshot: 5000,
            qty: 1,
          },
        ],
      },
      {
        id: `trx-demo-${Date.now()}-3`,
        orderNumber: "ORD-103",
        customerName: "Ahmad Rizki",
        orderType: "dine-in",
        tableNumber: "05",
        subtotal: 72000,
        discountType: null,
        discountValue: 0,
        discountAmount: 0,
        tax: 0,
        total: 72000,
        hppTotal: 34000,
        netProfit: 38000,
        cashReceived: 80000,
        change: 8000,
        createdAt: dayOffset(1, 1),
        items: [
          {
            id: "i5",
            menuItemId: "m2",
            nameSnapshot: "Paket Ayam Komplit",
            priceSnapshot: 24000,
            hppSnapshot: 11000,
            qty: 2,
          },
          {
            id: "i6",
            menuItemId: "m5",
            nameSnapshot: "Tahu Crispy Sambal Kecap",
            priceSnapshot: 12000,
            hppSnapshot: 6000,
            qty: 2,
          },
        ],
      },
      {
        id: `trx-demo-${Date.now()}-4`,
        orderNumber: "ORD-104",
        customerName: "Wahyu Hendra",
        orderType: "dine-in",
        tableNumber: "03",
        subtotal: 88000,
        discountType: "fixed",
        discountValue: 8000,
        discountAmount: 8000,
        tax: 0,
        total: 80000,
        hppTotal: 42000,
        netProfit: 38000,
        cashReceived: 100000,
        change: 20000,
        createdAt: dayOffset(2, 0),
        items: [
          {
            id: "i9",
            menuItemId: "m1",
            nameSnapshot: "Ayam Bakar Madu Nyamleng",
            priceSnapshot: 25000,
            hppSnapshot: 12000,
            qty: 2,
          },
          {
            id: "i10",
            menuItemId: "m3",
            nameSnapshot: "Ayam Geprek Sambal Korek",
            priceSnapshot: 28000,
            hppSnapshot: 14000,
            qty: 1,
          },
        ],
      },
    ];
    const updated = [...demo, ...transactions];
    setTransactions(updated);
    saveTransactions(updated);
    toast.success("4 transaksi simulasi berhasil ditambahkan");
  };

  const handleDeleteTransaction = (id: string) => {
    toast("Hapus transaksi ini dari riwayat lokal?", {
      action: {
        label: "Hapus",
        onClick: () => {
          const updated = transactions.filter((t) => t.id !== id);
          setTransactions(updated);
          saveTransactions(updated);
          toast.success("Transaksi dihapus dari tampilan");
        },
      },
    });
  };

  const handleResetHistory = () => {
    toast("Reset seluruh riwayat transaksi lokal?", {
      description: "Data di Supabase Cloud tetap aman saat disegarkan kembali.",
      action: {
        label: "Reset",
        onClick: () => {
          setTransactions([]);
          saveTransactions([]);
          toast.info("Riwayat lokal dikosongkan");
        },
      },
    });
  };

  const totalRevenue = filteredTransactions.reduce((sum, t) => sum + t.total, 0);
  const totalHpp = filteredTransactions.reduce((sum, t) => sum + t.hppTotal, 0);
  const totalNetProfit = filteredTransactions.reduce(
    (sum, t) => sum + t.netProfit,
    0
  );
  const totalTax = filteredTransactions.reduce((sum, t) => sum + t.tax, 0);

  return (
    <div className="space-y-5">
      {/* Top Toolbar: Mobile-Optimized Period Filter + Export Actions */}
      <div className="bg-surface-card p-3 sm:p-3.5 rounded-2xl border border-border-warm shadow-soft-card flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        {/* Period Filter */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3">
          <div className="flex items-center justify-between sm:justify-start gap-1.5 text-xs font-semibold text-ink-secondary">
            <span className="flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-brand-500" strokeWidth={1.85} />
              <span>Periode:</span>
            </span>
            <span className="sm:hidden text-[11px] font-medium text-ink-muted tabular-nums">
              {filteredTransactions.length} nota • PSAK 118
            </span>
          </div>

          <div className="grid grid-cols-4 sm:inline-flex items-center p-1 bg-surface-muted rounded-xl border border-border-warm">
            {PERIOD_OPTIONS.map((p) => {
              const isSelected = periodFilter === p.key;
              return (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => setPeriodFilter(p.key)}
                  className={`relative px-2 sm:px-3 py-1.5 rounded-[10px] text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer text-center ${
                    isSelected
                      ? "text-white"
                      : "text-ink-secondary hover:text-ink-primary"
                  }`}
                >
                  {isSelected && (
                    <motion.span
                      layoutId="laporan-period-pill"
                      transition={{
                        type: "spring",
                        stiffness: 450,
                        damping: 35,
                      }}
                      className="absolute inset-0 rounded-[10px] bg-[#181412] dark:bg-brand-500 shadow-xs"
                    />
                  )}
                  <span className="relative z-10 whitespace-nowrap">{p.label}</span>
                </button>
              );
            })}
          </div>

          <span className="hidden xl:inline-flex text-[11px] font-medium text-ink-muted tabular-nums">
            {filteredTransactions.length} transaksi • Standar PSAK 118 (2027) &amp; SAK EMKM
          </span>
        </div>

        {/* Right Actions: Refresh, Export PDF, Export Excel, Utility Dropdown */}
        <div className="grid grid-cols-[1fr_1fr_auto_auto] sm:flex items-center gap-2 justify-end">
          <Button
            size="sm"
            variant="outline"
            onClick={handleExportPDF}
            disabled={isExportingPdf}
            className="h-9 px-3 sm:px-3.5 text-xs font-semibold gap-1.5 rounded-xl bg-surface-card border-border-warm text-ink-primary hover:bg-surface-muted cursor-pointer"
          >
            {isExportingPdf ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-brand-500" />
            ) : (
              <FileText
                className="w-3.5 h-3.5 text-rose-600"
                strokeWidth={1.85}
              />
            )}
            <span>{isExportingPdf ? "PDF..." : "Export PDF"}</span>
          </Button>

          <Button
            size="sm"
            onClick={handleExportExcel}
            disabled={isExportingExcel}
            className="h-9 px-3 sm:px-3.5 text-xs font-semibold gap-1.5 rounded-xl bg-forest-600 hover:bg-forest-700 text-white cursor-pointer"
          >
            {isExportingExcel ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <FileSpreadsheet className="w-3.5 h-3.5" strokeWidth={1.85} />
            )}
            <span>
              {isExportingExcel ? "Excel..." : "Export Excel"}
            </span>
          </Button>

          <Button
            size="sm"
            variant="outline"
            onClick={() => loadTransactions(true)}
            disabled={isRefreshing}
            className="h-9 w-9 sm:w-auto sm:px-3 text-xs font-semibold gap-1.5 rounded-xl bg-surface-card border-border-warm text-ink-secondary hover:text-ink-primary cursor-pointer"
            title="Sinkronkan ulang transaksi"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isRefreshing ? "animate-spin" : ""}`}
              strokeWidth={1.85}
            />
            <span className="hidden sm:inline">Sinkron</span>
          </Button>

          {/* Clean Utility Dropdown for Demo / Reset */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                size="icon"
                variant="outline"
                className="h-9 w-9 rounded-xl bg-surface-card border-border-warm text-ink-secondary hover:text-ink-primary cursor-pointer"
                title="Opsi Data Tambahan"
              >
                <MoreHorizontal className="w-4 h-4" strokeWidth={1.85} />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              className="w-52 rounded-2xl bg-surface-card border-border-warm shadow-ambient"
            >
              <DropdownMenuItem
                onClick={handleLoadDemoData}
                className="text-xs font-medium gap-2 rounded-xl cursor-pointer"
              >
                <Database className="w-3.5 h-3.5 text-brand-500" strokeWidth={1.85} />
                <span>Muat Simulasi Demo</span>
              </DropdownMenuItem>
              <DropdownMenuSeparator className="bg-border-warm" />
              <DropdownMenuItem
                onClick={handleResetHistory}
                className="text-xs font-medium gap-2 rounded-xl text-rose-600 focus:text-rose-600 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.85} />
                <span>Reset Cache Lokal</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* KPI Stat Cards */}
      <StatsCards
        totalRevenue={totalRevenue}
        totalHpp={totalHpp}
        netProfit={totalNetProfit}
        totalTax={totalTax}
        transactionCount={filteredTransactions.length}
      />

      {/* AI Executive Copilot Card */}
      <AiInsightCard
        transactions={filteredTransactions}
        periodLabel={getPeriodLabel()}
      />

      {/* Primary Analytics Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2">
          <SalesTrendChart transactions={filteredTransactions} />
        </div>
        <div className="lg:col-span-1">
          <CategoryPieChart transactions={filteredTransactions} />
        </div>
      </div>

      {/* Best Seller & Menu Performance */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-1">
          <TopMenuBarChart transactions={filteredTransactions} />
        </div>
        <div className="lg:col-span-2">
          <MenuPerformanceTable transactions={filteredTransactions} />
        </div>
      </div>

      {/* Full Transaction History */}
      <HistoryTable
        transactions={filteredTransactions}
        onDeleteTransaction={handleDeleteTransaction}
      />
    </div>
  );
}
