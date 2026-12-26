"use client";

import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
  type ChartOptions,
} from "chart.js";
import { Bar } from "react-chartjs-2";
import { Transaction } from "@/types";
import { Flame } from "lucide-react";
import { useTheme } from "next-themes";
import { useMemo } from "react";

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend
);

interface TopMenuBarChartProps {
  transactions: Transaction[];
}

export default function TopMenuBarChart({
  transactions,
}: TopMenuBarChartProps) {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";

  const itemMap: Record<
    string,
    { name: string; qty: number; revenue: number }
  > = {};

  transactions.forEach((t) => {
    t.items.forEach((item) => {
      const key = item.nameSnapshot;
      if (!itemMap[key]) {
        itemMap[key] = { name: key, qty: 0, revenue: 0 };
      }
      itemMap[key].qty += item.qty;
      itemMap[key].revenue += item.qty * item.priceSnapshot;
    });
  });

  const sortedItems = Object.values(itemMap)
    .sort((a, b) => b.qty - a.qty)
    .slice(0, 5);

  const labels = sortedItems.map((i) => i.name);
  const qtyData = sortedItems.map((i) => i.qty);

  const data = {
    labels: labels.length > 0 ? labels : ["Belum ada transaksi"],
    datasets: [
      {
        label: "Porsi Terjual",
        data: qtyData.length > 0 ? qtyData : [0],
        backgroundColor: isDark
          ? "rgba(218, 109, 70, 0.88)"
          : "rgba(200, 67, 27, 0.88)",
        borderColor: isDark ? "#DA6D46" : "#C8431B",
        borderWidth: 1,
        borderRadius: 8,
        borderSkipped: false,
      },
    ],
  };

  const options: ChartOptions<"bar"> = useMemo(
    () => ({
      indexAxis: "y" as const,
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: "#181412",
          titleColor: "#FAF8F5",
          bodyColor: "#E7E1D8",
          borderColor: "#302924",
          borderWidth: 1,
          titleFont: { size: 12, weight: "bold" },
          bodyFont: { size: 11 },
          padding: 12,
          cornerRadius: 12,
          callbacks: {
            label: function (context) {
              const idx = context.dataIndex;
              const item = sortedItems[idx];
              if (!item) return "";
              return [
                `  Terjual: ${item.qty} porsi`,
                `  Omzet: Rp ${item.revenue.toLocaleString("id-ID")}`,
              ];
            },
          },
        },
      },
      scales: {
        x: {
          grid: {
            color: isDark
              ? "rgba(231, 225, 216, 0.08)"
              : "rgba(231, 225, 216, 0.85)",
          },
          ticks: {
            font: { size: 10.5, weight: "bold" },
            color: isDark ? "#8E847C" : "#8C837C",
          },
        },
        y: {
          grid: { display: false },
          ticks: {
            font: { size: 11, weight: "bold" },
            color: isDark ? "#FAF8F5" : "#181412",
          },
        },
      },
    }),
    [isDark, sortedItems]
  );

  return (
    <div className="bg-surface-card p-5 rounded-2xl border border-border-warm shadow-soft-card flex flex-col h-[340px]">
      <div className="flex items-center justify-between mb-3 border-b border-border-warm pb-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8.5 h-8.5 bg-brand-50 dark:bg-brand-500/15 text-brand-500 rounded-xl flex items-center justify-center shrink-0">
            <Flame className="w-4 h-4" strokeWidth={1.85} />
          </div>
          <div>
            <h3 className="font-heading font-bold text-ink-primary text-sm">
              Top 5 Menu Terlaris
            </h3>
            <p className="text-[11px] text-ink-muted">
              Peringkat volume porsi terjual tertinggi
            </p>
          </div>
        </div>

        <span className="text-[10.5px] font-semibold text-brand-600 dark:text-brand-300 bg-brand-50 dark:bg-brand-500/15 border border-brand-200/70 px-2.5 py-0.5 rounded-full">
          Best Seller
        </span>
      </div>

      <div className="flex-1 w-full relative">
        <Bar data={data} options={options} />
      </div>
    </div>
  );
}
