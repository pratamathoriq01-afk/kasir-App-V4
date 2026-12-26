"use client";

import { Transaction } from "@/types";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { BarChart2 } from "lucide-react";

interface MenuPerformanceTableProps {
  transactions: Transaction[];
}

export default function MenuPerformanceTable({
  transactions,
}: MenuPerformanceTableProps) {
  const itemMap: Record<
    string,
    {
      name: string;
      qty: number;
      grossRevenue: number;
      netRevenue: number;
      hpp: number;
    }
  > = {};

  transactions.forEach((t) => {
    const trxGross = t.items.reduce(
      (sum, i) => sum + i.qty * Number(i.priceSnapshot || 0),
      0
    );
    const discountAmount = Number(t.discountAmount || 0);
    const netRatio =
      trxGross > 0 ? Math.max(0, (trxGross - discountAmount) / trxGross) : 1;

    t.items.forEach((item) => {
      const name = item.nameSnapshot;
      if (!itemMap[name]) {
        itemMap[name] = {
          name,
          qty: 0,
          grossRevenue: 0,
          netRevenue: 0,
          hpp: 0,
        };
      }
      const itemGross = item.qty * Number(item.priceSnapshot || 0);
      const itemNet = Math.round(itemGross * netRatio);

      itemMap[name].qty += item.qty;
      itemMap[name].grossRevenue += itemGross;
      itemMap[name].netRevenue += itemNet;
      itemMap[name].hpp += item.qty * Number(item.hppSnapshot || 0);
    });
  });

  const sortedList = Object.values(itemMap).sort(
    (a, b) => b.netRevenue - a.netRevenue
  );

  return (
    <div className="bg-surface-card rounded-2xl border border-border-warm shadow-soft-card overflow-hidden flex flex-col h-[340px]">
      <div className="px-5 py-4 border-b border-border-warm flex flex-col sm:flex-row sm:items-center justify-between gap-1 shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-8.5 h-8.5 bg-surface-muted text-ink-secondary rounded-xl flex items-center justify-center shrink-0">
            <BarChart2 className="w-4 h-4" strokeWidth={1.85} />
          </div>
          <div>
            <h3 className="font-heading font-bold text-ink-primary text-sm">
              Performa Profitabilitas Per Menu
            </h3>
            <p className="text-[11px] text-ink-muted">
              Omzet &amp; laba bersih setelah alokasi proporsional diskon voucher
            </p>
          </div>
        </div>
        <span className="text-[11px] text-ink-muted font-medium tabular-nums">
          {sortedList.length} produk terjual
        </span>
      </div>

      <div className="flex-1 overflow-auto">
        <Table>
          <TableHeader className="bg-surface-muted/80 sticky top-0 z-10 border-b border-border-warm">
            <TableRow className="hover:bg-transparent">
              <TableHead className="font-semibold text-[11px] uppercase tracking-wider text-ink-muted pl-5">
                Nama Menu
              </TableHead>
              <TableHead className="font-semibold text-[11px] uppercase tracking-wider text-ink-muted text-right">
                Qty
              </TableHead>
              <TableHead className="font-semibold text-[11px] uppercase tracking-wider text-ink-muted text-right">
                Omzet Netto
              </TableHead>
              <TableHead className="font-semibold text-[11px] uppercase tracking-wider text-ink-muted text-right">
                Total HPP
              </TableHead>
              <TableHead className="font-semibold text-[11px] uppercase tracking-wider text-ink-muted text-right pr-5">
                Laba Bersih
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sortedList.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={5}
                  className="text-center py-10 text-ink-muted text-xs"
                >
                  Belum ada data item terjual dalam periode ini.
                </TableCell>
              </TableRow>
            ) : (
              sortedList.map((item, idx) => {
                const profit = item.netRevenue - item.hpp;
                return (
                  <TableRow
                    key={idx}
                    className="hover:bg-surface-subtle/40 transition-colors border-b border-border-warm/60 last:border-b-0"
                  >
                    <TableCell className="font-semibold text-ink-primary text-xs pl-5">
                      {item.name}
                    </TableCell>
                    <TableCell className="text-right font-semibold text-ink-primary text-xs tabular-nums">
                      {item.qty}
                    </TableCell>
                    <TableCell className="text-right font-semibold text-ink-primary text-xs tabular-nums">
                      Rp {item.netRevenue.toLocaleString("id-ID")}
                    </TableCell>
                    <TableCell className="text-right text-ink-secondary text-xs tabular-nums">
                      Rp {item.hpp.toLocaleString("id-ID")}
                    </TableCell>
                    <TableCell
                      className={`text-right font-bold text-xs tabular-nums pr-5 ${
                        profit >= 0
                          ? "text-forest-600 dark:text-forest-200"
                          : "text-rose-600"
                      }`}
                    >
                      {profit >= 0
                        ? `+Rp ${profit.toLocaleString("id-ID")}`
                        : `-Rp ${Math.abs(profit).toLocaleString("id-ID")}`}
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
