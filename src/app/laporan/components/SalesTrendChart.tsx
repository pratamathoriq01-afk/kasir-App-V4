"use client";

import { useRef, useMemo } from "react";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler,
  type ChartOptions,
  type ScriptableContext,
} from "chart.js";
import { Line } from "react-chartjs-2";
import { Transaction } from "@/types";
import { TrendingUp } from "lucide-react";
import { useTheme } from "next-themes";

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

interface SalesTrendChartProps {
  transactions: Transaction[];
}

export default function SalesTrendChart({ transactions }: SalesTrendChartProps) {
  const chartRef = useRef<ChartJS<"line"> | null>(null);
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";

  const grouped: Record<
    string,
    { omzet: number; laba: number; count: number }
  > = {};

  const sorted = [...transactions].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  );

  sorted.forEach((t) => {
    const dateStr = new Date(t.createdAt).toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "short",
    });
    if (!grouped[dateStr]) {
      grouped[dateStr] = { omzet: 0, laba: 0, count: 0 };
    }
    grouped[dateStr].omzet += t.total;
    grouped[dateStr].laba += t.netProfit;
    grouped[dateStr].count += 1;
  });

  const labels = Object.keys(grouped);
  const omzetData = Object.values(grouped).map((g) => g.omzet);
  const labaData = Object.values(grouped).map((g) => g.laba);

  const data = {
    labels: labels.length > 0 ? labels : ["Hari ini"],
    datasets: [
      {
        fill: true,
        label: "Total Omzet",
        data: omzetData.length > 0 ? omzetData : [0],
        borderColor: isDark ? "#DA6D46" : "#C8431B",
        backgroundColor: (context: ScriptableContext<"line">) => {
          const chart = context.chart;
          const { ctx, chartArea } = chart;
          if (!chartArea) return "rgba(200, 67, 27, 0.1)";
          const gradient = ctx.createLinearGradient(
            0,
            chartArea.top,
            0,
            chartArea.bottom
          );
          gradient.addColorStop(
            0,
            isDark ? "rgba(218, 109, 70, 0.28)" : "rgba(200, 67, 27, 0.22)"
          );
          gradient.addColorStop(1, "rgba(200, 67, 27, 0.0)");
          return gradient;
        },
        borderWidth: 2.5,
        tension: 0.36,
        pointRadius: 3.5,
        pointBackgroundColor: isDark ? "#DA6D46" : "#C8431B",
        pointBorderColor: isDark ? "#1C1815" : "#FFFFFF",
        pointBorderWidth: 2,
        pointHoverRadius: 6,
      },
      {
        fill: true,
        label: "Laba Bersih",
        data: labaData.length > 0 ? labaData : [0],
        borderColor: isDark ? "#A7D0BC" : "#145338",
        backgroundColor: (context: ScriptableContext<"line">) => {
          const chart = context.chart;
          const { ctx, chartArea } = chart;
          if (!chartArea) return "rgba(20, 83, 56, 0.08)";
          const gradient = ctx.createLinearGradient(
            0,
            chartArea.top,
            0,
            chartArea.bottom
          );
          gradient.addColorStop(
            0,
            isDark ? "rgba(167, 208, 188, 0.22)" : "rgba(20, 83, 56, 0.18)"
          );
          gradient.addColorStop(1, "rgba(20, 83, 56, 0.0)");
          return gradient;
        },
        borderWidth: 2.5,
        tension: 0.36,
        pointRadius: 3.5,
        pointBackgroundColor: isDark ? "#A7D0BC" : "#145338",
        pointBorderColor: isDark ? "#1C1815" : "#FFFFFF",
        pointBorderWidth: 2,
        pointHoverRadius: 6,
      },
    ],
  };

  const options: ChartOptions<"line"> = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      interaction: {
        mode: "index",
        intersect: false,
      },
      plugins: {
        legend: {
          position: "top" as const,
          align: "end" as const,
          labels: {
            usePointStyle: true,
            pointStyle: "circle",
            padding: 16,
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
          boxPadding: 6,
          callbacks: {
            label: function (context) {
              const label = context.dataset.label || "";
              const value = context.parsed.y || 0;
              return `  ${label}: Rp ${value.toLocaleString("id-ID")}`;
            },
            afterBody: function (items) {
              if (!items.length) return "";
              const idx = items[0].dataIndex;
              const omzet = omzetData[idx] || 0;
              const laba = labaData[idx] || 0;
              const marginPct =
                omzet > 0 ? ((laba / omzet) * 100).toFixed(1) : "0.0";
              return `\n  Margin Laba: ${marginPct}%`;
            },
          },
        },
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: {
            font: { size: 11, weight: "normal" },
            color: isDark ? "#8E847C" : "#8C837C",
          },
        },
        y: {
          grid: {
            color: isDark
              ? "rgba(231, 225, 216, 0.08)"
              : "rgba(231, 225, 216, 0.85)",
          },
          ticks: {
            font: { size: 10.5, weight: "normal" },
            color: isDark ? "#8E847C" : "#8C837C",
            callback: function (val: string | number) {
              const num = Number(val);
              if (num >= 1000000) return `Rp ${(num / 1000000).toFixed(1)}jt`;
              if (num >= 1000) return `Rp ${(num / 1000).toFixed(0)}rb`;
              return "Rp " + num.toLocaleString("id-ID");
            },
          },
        },
      },
    }),
    [isDark, omzetData, labaData]
  );

  return (
    <div className="bg-surface-card p-5 rounded-2xl border border-border-warm shadow-soft-card flex flex-col h-[340px]">
      <div className="flex items-center justify-between mb-3 border-b border-border-warm pb-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8.5 h-8.5 bg-brand-50 dark:bg-brand-500/15 text-brand-500 rounded-xl flex items-center justify-center shrink-0">
            <TrendingUp className="w-4 h-4" strokeWidth={1.85} />
          </div>
          <div>
            <h3 className="font-heading font-bold text-ink-primary text-sm">
              Tren Omzet &amp; Laba Harian
            </h3>
            <p className="text-[11px] text-ink-muted">
              Perbandingan pendapatan kotor terhadap laba bersih harian
            </p>
          </div>
        </div>

        <span className="text-[11px] font-semibold text-ink-secondary bg-surface-muted border border-border-warm px-2.5 py-1 rounded-full tabular-nums">
          {labels.length} Hari
        </span>
      </div>

      <div className="flex-1 w-full relative">
        <Line ref={chartRef} data={data} options={options} />
      </div>
    </div>
  );
}
