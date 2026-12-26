"use client";

import { Chart as ChartJS, ArcElement, Tooltip, Legend, type ChartOptions } from "chart.js";
import { Doughnut } from "react-chartjs-2";
import { Transaction } from "@/types";
import { useTheme } from "next-themes";
import { useMemo } from "react";
import { PieChart } from "lucide-react";

ChartJS.register(ArcElement, Tooltip, Legend);

interface CategoryPieChartProps {
  transactions: Transaction[];
}

export default function CategoryPieChart({
  transactions,
}: CategoryPieChartProps) {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";

  let makananRev = 0;
  let minumanRev = 0;
  let cemilanRev = 0;

  transactions.forEach((t) => {
    const trxGross = t.items.reduce(
      (sum, i) => sum + i.qty * Number(i.priceSnapshot || 0),
      0
    );
    const discountAmount = Number(t.discountAmount || 0);
    const netRatio =
      trxGross > 0 ? Math.max(0, (trxGross - discountAmount) / trxGross) : 1;

    t.items.forEach((item) => {
      const itemWithCat = item as typeof item & {
        category?: string;
        categorySnapshot?: string;
      };
      const itemCat = itemWithCat.category || itemWithCat.categorySnapshot;
      const grossRev = Number(item.priceSnapshot || 0) * item.qty;
      const rev = Math.round(grossRev * netRatio);
      const name = item.nameSnapshot.toLowerCase();

      if (
        itemCat === "Minuman" ||
        itemCat === "Beverage" ||
        itemCat === "Menu Minuman"
      ) {
        minumanRev += rev;
      } else if (
        itemCat === "Cemilan" ||
        itemCat === "Snack" ||
        itemCat === "Cemilan & Snack"
      ) {
        cemilanRev += rev;
      } else if (
        itemCat === "Makanan" ||
        itemCat === "Food" ||
        itemCat === "Menu Ayam Nyamleng" ||
        itemCat === "Menu Ikan Nyamleng"
      ) {
        makananRev += rev;
      } else if (
        name.includes("es ") ||
        name.includes("kopi") ||
        name.includes("teh") ||
        name.includes("jeruk") ||
        name.includes("minuman") ||
        name.includes("susu") ||
        name.includes("jus")
      ) {
        minumanRev += rev;
      } else if (
        name.includes("tahu") ||
        name.includes("pisang") ||
        name.includes("cemilan") ||
        name.includes("snack") ||
        name.includes("kentang") ||
        name.includes("cireng")
      ) {
        cemilanRev += rev;
      } else {
        makananRev += rev;
      }
    });
  });

  const totalCatRev = makananRev + minumanRev + cemilanRev;

  const data = {
    labels: ["Makanan Utama", "Minuman", "Cemilan & Snack"],
    datasets: [
      {
        data: [makananRev, minumanRev, cemilanRev],
        backgroundColor: [
          isDark ? "#DA6D46" : "#C8431B", // Artisan Terracotta
          isDark ? "#A7D0BC" : "#145338", // Forest Green
          isDark ? "#E5B454" : "#C88A1E", // Warm Gold
        ],
        hoverBackgroundColor: [
          "#A83513",
          "#0E3D29",
          "#A66F12",
        ],
        borderWidth: 3,
        borderColor: isDark ? "#1C1815" : "#FFFFFF",
        hoverOffset: 6,
      },
    ],
  };

  const options: ChartOptions<"doughnut"> = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      cutout: "72%",
      plugins: {
        legend: {
          position: "bottom" as const,
          labels: {
            usePointStyle: true,
            pointStyle: "circle",
            padding: 14,
            font: { family: "Inter, sans-serif", size: 11, weight: "bold" },
            color: isDark ? "#C5BCB4" : "#57504B",
          },
        },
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
            label: (context) => {
              const val = Number(context.raw || 0);
              const pct =
                totalCatRev > 0 ? Math.round((val / totalCatRev) * 100) : 0;
              return ` ${context.label}: Rp ${val.toLocaleString("id-ID")} (${pct}%)`;
            },
          },
        },
      },
    }),
    [isDark, totalCatRev]
  );

  return (
    <div className="bg-surface-card p-5 rounded-2xl border border-border-warm shadow-soft-card flex flex-col justify-between h-[340px]">
      <div className="flex items-center gap-2.5 border-b border-border-warm pb-3 mb-2">
        <div className="w-8.5 h-8.5 bg-gold-50 dark:bg-gold-600/20 text-gold-600 dark:text-gold-200 rounded-xl flex items-center justify-center shrink-0">
          <PieChart className="w-4 h-4" strokeWidth={1.85} />
        </div>
        <div>
          <h3 className="font-heading font-bold text-ink-primary text-sm">
            Proporsi Omzet Kategori
          </h3>
          <p className="text-[11px] text-ink-muted">
            Kontribusi pendapatan per kelompok menu
          </p>
        </div>
      </div>

      <div className="relative flex-1 w-full flex items-center justify-center my-1">
        <Doughnut data={data} options={options} />
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none pb-7">
          <span className="text-[10px] font-semibold text-ink-muted uppercase tracking-wider">
            Total Omzet
          </span>
          <span className="font-heading text-sm sm:text-base font-bold text-ink-primary tabular-nums mt-0.5">
            Rp {totalCatRev.toLocaleString("id-ID")}
          </span>
        </div>
      </div>
    </div>
  );
}
