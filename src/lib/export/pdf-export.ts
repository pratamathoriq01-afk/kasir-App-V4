import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import type { ChartConfiguration, ChartType } from "chart.js";
import { Transaction } from "@/types";
import {
  computePsak118Summary,
  formatIdr,
  type RiskLevel,
} from "./financial-metrics";

type RGB = [number, number, number];

// Kedai Nyamleng Enterprise Brand Palette (100% aligned with DESIGN_SYSTEM.md)
const C = {
  ESPRESSO: [24, 20, 18] as RGB,
  TERRACOTTA: [200, 67, 27] as RGB,
  TERRACOTTA_TINT: [253, 241, 236] as RGB,
  FOREST: [20, 83, 56] as RGB,
  FOREST_TINT: [236, 245, 240] as RGB,
  GOLD: [166, 111, 18] as RGB,
  GOLD_TINT: [253, 248, 236] as RGB,
  ROSE: [225, 29, 72] as RGB,
  ROSE_TINT: [255, 241, 242] as RGB,
  WHITE: [255, 255, 255] as RGB,
  CANVAS: [250, 248, 245] as RGB,
  MUTED: [243, 239, 234] as RGB,
  BORDER: [206, 198, 188] as RGB,
  INK_PRIMARY: [24, 20, 18] as RGB,
  INK_SECONDARY: [74, 68, 63] as RGB,
  INK_MUTED: [115, 107, 100] as RGB,
};

interface JsPdfWithAutoTable extends jsPDF {
  lastAutoTable?: { finalY: number };
}

interface LoadedFontsCache {
  jakartaBold: string;
  interRegular: string;
  interBold: string;
  interItalic: string;
}

let cachedFontBase64: LoadedFontsCache | null = null;

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = "";
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

async function fetchFontBase64(path: string): Promise<string> {
  const res = await fetch(path);
  if (!res.ok) throw new Error(`Failed to fetch font: ${path}`);
  return arrayBufferToBase64(await res.arrayBuffer());
}

/**
 * Registers real Kedai Nyamleng brand fonts (Plus Jakarta Sans + Inter) into jsPDF.
 * Falls back cleanly to built-in Helvetica if fonts cannot be fetched.
 */
async function registerBrandFonts(
  doc: jsPDF
): Promise<{ headingFont: string; bodyFont: string }> {
  try {
    if (!cachedFontBase64) {
      const [jakartaBold, interRegular, interBold, interItalic] =
        await Promise.all([
          fetchFontBase64("/fonts/PlusJakartaSans-Bold.ttf"),
          fetchFontBase64("/fonts/Inter-Regular.ttf"),
          fetchFontBase64("/fonts/Inter-Bold.ttf"),
          fetchFontBase64("/fonts/Inter-Italic.ttf"),
        ]);
      cachedFontBase64 = {
        jakartaBold,
        interRegular,
        interBold,
        interItalic,
      };
    }

    doc.addFileToVFS("PlusJakartaSans-Bold.ttf", cachedFontBase64.jakartaBold);
    doc.addFont("PlusJakartaSans-Bold.ttf", "PlusJakartaSans", "bold");

    doc.addFileToVFS("Inter-Regular.ttf", cachedFontBase64.interRegular);
    doc.addFont("Inter-Regular.ttf", "Inter", "normal");

    doc.addFileToVFS("Inter-Bold.ttf", cachedFontBase64.interBold);
    doc.addFont("Inter-Bold.ttf", "Inter", "bold");

    doc.addFileToVFS("Inter-Italic.ttf", cachedFontBase64.interItalic);
    doc.addFont("Inter-Italic.ttf", "Inter", "italic");

    return { headingFont: "PlusJakartaSans", bodyFont: "Inter" };
  } catch (err) {
    console.warn("PDF brand font fallback to helvetica:", err);
    return { headingFont: "helvetica", bodyFont: "helvetica" };
  }
}

/** Renders a Chart.js configuration to a crisp high-DPI PNG data URL */
async function renderChartToBase64<T extends ChartType = ChartType>(
  config: ChartConfiguration<T>,
  width = 1100,
  height = 330
): Promise<string> {
  return new Promise((resolve, reject) => {
    try {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      canvas.style.visibility = "hidden";
      canvas.style.position = "absolute";
      canvas.style.left = "-9999px";
      document.body.appendChild(canvas);

      const ctx = canvas.getContext("2d");
      if (!ctx) {
        document.body.removeChild(canvas);
        reject(new Error("Gagal membuat 2D context untuk Canvas PDF"));
        return;
      }

      import("chart.js/auto")
        .then(({ default: Chart }) => {
          const mergedConfig = {
            ...config,
            options: {
              ...(config.options ?? {}),
              animation: false as const,
              responsive: false,
              maintainAspectRatio: false,
            },
          } as ChartConfiguration<T>;
          const chartInstance = new Chart<T>(ctx, mergedConfig);

          setTimeout(() => {
            const base64Img = chartInstance.toBase64Image("image/png", 1.0);
            chartInstance.destroy();
            document.body.removeChild(canvas);
            resolve(base64Img);
          }, 120);
        })
        .catch((err) => {
          document.body.removeChild(canvas);
          reject(err);
        });
    } catch (err) {
      reject(err);
    }
  });
}

function drawSectionHeading(
  doc: jsPDF,
  headingFont: string,
  code: string,
  title: string,
  x: number,
  y: number,
  cw: number
) {
  doc.setFillColor(...C.ESPRESSO);
  doc.roundedRect(x, y, 10, 7.5, 1.2, 1.2, "F");
  doc.setFont(headingFont, "bold");
  doc.setFontSize(9);
  doc.setTextColor(...C.WHITE);
  doc.text(code, x + 5, y + 5.3, { align: "center" });

  doc.setFont(headingFont, "bold");
  doc.setFontSize(11);
  doc.setTextColor(...C.INK_PRIMARY);
  doc.text(title, x + 13, y + 5.4);

  doc.setDrawColor(...C.ESPRESSO);
  doc.setLineWidth(0.35);
  doc.line(x, y + 9.2, x + cw, y + 9.2);
}

function riskColor(risk: RiskLevel): RGB {
  if (risk === "LOW") return C.FOREST;
  if (risk === "MODERATE") return C.GOLD;
  return C.ROSE;
}

function riskBg(risk: RiskLevel): RGB {
  if (risk === "LOW") return C.FOREST_TINT;
  if (risk === "MODERATE") return C.GOLD_TINT;
  return C.ROSE_TINT;
}

export async function exportTransactionsToPDF(
  transactions: Transaction[],
  periodLabel: string = "Semua Periode"
) {
  const doc = new jsPDF("p", "mm", "a4") as JsPdfWithAutoTable;
  const { headingFont, bodyFont } = await registerBrandFonts(doc);

  const PW = 210;
  const PH = 297;
  const ML = 14;
  const CW = PW - ML * 2; // 182mm printable width

  const summary = computePsak118Summary(transactions);
  const now = new Date();
  const docNo = `KN/FIN/${now.getFullYear()}/${String(
    now.getMonth() + 1
  ).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}`;
  const printedDateLong = now.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });

  // =========================================================================
  // PAGE 1 — KOP FORMAL + LAPORAN LABA RUGI (PSAK 118 / SAK EMKM) + MPM
  // =========================================================================
  // Top Enterprise Bar
  doc.setFillColor(...C.ESPRESSO);
  doc.rect(0, 0, PW, 4, "F");
  doc.setFillColor(...C.TERRACOTTA);
  doc.rect(0, 4, PW, 1.2, "F");

  // Left Entity Identity — Strictly Constrained <= 118mm so ZERO overlap with Meta Box
  doc.setFont(headingFont, "bold");
  doc.setFontSize(17.5);
  doc.setTextColor(...C.INK_PRIMARY);
  doc.text("KEDAI NYAMLENG MALANG", ML, 14.5);

  doc.setFont(bodyFont, "bold");
  doc.setFontSize(10);
  doc.setTextColor(...C.TERRACOTTA);
  doc.text("LAPORAN KEUANGAN & AUDIT PENJUALAN", ML, 20);

  doc.setFont(bodyFont, "normal");
  doc.setFontSize(8.2);
  doc.setTextColor(...C.INK_SECONDARY);
  doc.text(
    "Jl. Laksada Adi Sucipto Gg.14 No 42, Kel. Blimbing, Kota Malang",
    ML,
    25
  );
  doc.text("WA: 085113661387  |  Disajikan dalam Rupiah (IDR)", ML, 29.2);

  doc.setFont(bodyFont, "italic");
  doc.setFontSize(7.9);
  doc.setTextColor(...C.INK_MUTED);
  doc.text(
    "Standar PSAK 118 (IFRS 18, Efektif 2027) & SAK EMKM",
    ML,
    33.3
  );

  // Right Document Meta Box (x = 138..196 -> 6mm+ clean gap from left text)
  const metaW = 58;
  const metaX = PW - ML - metaW;
  doc.setFillColor(...C.CANVAS);
  doc.setDrawColor(...C.ESPRESSO);
  doc.setLineWidth(0.35);
  doc.roundedRect(metaX, 8.5, metaW, 25.5, 2, 2, "FD");

  doc.setFont(bodyFont, "normal");
  doc.setFontSize(7.9);
  doc.setTextColor(...C.INK_SECONDARY);
  doc.text(`No. Dok : ${docNo}`, metaX + 3, 13.8);
  doc.text(`Periode : ${periodLabel}`, metaX + 3, 18.4);
  doc.text(`Dicetak : ${printedDateLong}`, metaX + 3, 23);

  // Overall Health Badge inside Meta Box
  const healthBg = riskBg(summary.gpmEval.risk);
  const healthFg = riskColor(summary.gpmEval.risk);
  doc.setFillColor(...healthBg);
  doc.roundedRect(metaX + 3, 25.5, metaW - 6, 5.8, 1.2, 1.2, "F");
  doc.setFont(bodyFont, "bold");
  doc.setFontSize(7.6);
  doc.setTextColor(...healthFg);
  doc.text(`MARGIN: ${summary.gpmEval.label}`, metaX + metaW / 2, 29.4, {
    align: "center",
  });

  // Formal Double Divider
  doc.setDrawColor(...C.ESPRESSO);
  doc.setLineWidth(0.7);
  doc.line(ML, 37, PW - ML, 37);
  doc.setLineWidth(0.25);
  doc.line(ML, 38.1, PW - ML, 38.1);

  let curY = 43;

  // ── 01: LAPORAN LABA RUGI (PSAK 118 / SAK EMKM) ───────────────────────────
  drawSectionHeading(
    doc,
    headingFont,
    "01",
    "LAPORAN LABA RUGI (PSAK 118 / IFRS 18 READY)",
    ML,
    curY,
    CW
  );
  curY += 12;

  const pctNet = (val: number) =>
    summary.netRevenue > 0
      ? `${((val / summary.netRevenue) * 100).toFixed(1)}%`
      : "0.0%";

  const plBody = [
    ["A.", "KATEGORI OPERASI (OPERATING CATEGORY)", "", ""],
    [
      "4100",
      "   Pendapatan Usaha Bruto (Penjualan Kotor)",
      formatIdr(summary.grossSales),
      pctNet(summary.grossSales),
    ],
    [
      "4110",
      "   Dikurangi: Potongan Harga & Voucher Promo",
      formatIdr(-summary.totalDiscount),
      pctNet(-summary.totalDiscount),
    ],
    [
      "",
      "Pendapatan Usaha Netto",
      formatIdr(summary.netRevenue),
      summary.netRevenue > 0 ? "100.0%" : "0.0%",
    ],
    [
      "5100",
      "   Beban Pokok Penjualan (HPP Bahan Baku & Porsi)",
      formatIdr(-summary.totalHpp),
      pctNet(summary.totalHpp),
    ],
    [
      "",
      "LABA (RUGI) OPERASI — Subtotal Wajib PSAK 118",
      formatIdr(summary.operatingProfit),
      pctNet(summary.operatingProfit),
    ],
    ["B.", "KATEGORI INVESTASI (INVESTING CATEGORY)", "", ""],
    [
      "7100",
      "   Penghasilan / (Beban) Aktivitas Investasi",
      formatIdr(summary.investingIncome),
      "0.0%",
    ],
    [
      "",
      "LABA SEBELUM PENDANAAN & PAJAK — Subtotal Wajib PSAK 118",
      formatIdr(summary.profitBeforeFinancingAndTax),
      pctNet(summary.profitBeforeFinancingAndTax),
    ],
    ["C.", "KATEGORI PENDANAAN & PAJAK (FINANCING & TAX)", "", ""],
    [
      "7200",
      "   Beban Pendanaan / Bunga Pinjaman",
      formatIdr(summary.financingExpense),
      "0.0%",
    ],
    [
      "8100",
      "   Pajak Restoran PB1 (Status UMKM Non-PKP / Titipan)",
      formatIdr(summary.totalTax),
      pctNet(summary.totalTax),
    ],
    [
      "",
      "LABA BERSIH PERIODE BERJALAN (NET PROFIT)",
      formatIdr(summary.netProfit),
      pctNet(summary.netProfit),
    ],
  ];

  const sectionRowIndices = new Set([0, 6, 9]);
  const subtotalRowIndices = new Set([3, 5, 8]);
  const finalTotalRowIdx = 12;

  autoTable(doc, {
    startY: curY,
    head: [["Kode", "Uraian Pos Laporan Laba Rugi", "Jumlah (IDR)", "% Netto"]],
    body: plBody,
    theme: "grid",
    headStyles: {
      font: bodyFont,
      fillColor: C.ESPRESSO,
      textColor: C.WHITE,
      fontStyle: "bold",
      fontSize: 9.5,
      cellPadding: { top: 3.2, bottom: 3.2, left: 3.2, right: 3.2 },
      lineColor: C.ESPRESSO,
      lineWidth: 0.25,
    },
    styles: {
      font: bodyFont,
      fontSize: 9.2,
      cellPadding: { top: 2.6, bottom: 2.6, left: 3.2, right: 3.2 },
      textColor: C.INK_PRIMARY,
      lineColor: C.BORDER,
      lineWidth: 0.2,
    },
    columnStyles: {
      0: { cellWidth: 18, halign: "center" },
      1: { cellWidth: 102 },
      2: { cellWidth: 40, halign: "right" },
      3: { cellWidth: 22, halign: "right" },
    },
    didParseCell: (data) => {
      if (data.section !== "body") return;
      const idx = data.row.index;
      if (sectionRowIndices.has(idx)) {
        data.cell.styles.fillColor = C.MUTED;
        data.cell.styles.fontStyle = "bold";
        data.cell.styles.fontSize = 8.8;
      } else if (subtotalRowIndices.has(idx)) {
        data.cell.styles.fillColor = C.CANVAS;
        data.cell.styles.fontStyle = "bold";
        data.cell.styles.fontSize = 9.3;
      } else if (idx === finalTotalRowIdx) {
        data.cell.styles.fillColor = C.FOREST_TINT;
        data.cell.styles.textColor = C.FOREST;
        data.cell.styles.fontStyle = "bold";
        data.cell.styles.fontSize = 10;
      }
    },
    didDrawCell: (data) => {
      if (data.section !== "body") return;
      const idx = data.row.index;
      if (subtotalRowIndices.has(idx)) {
        doc.setDrawColor(...C.ESPRESSO);
        doc.setLineWidth(0.35);
        doc.line(
          data.cell.x,
          data.cell.y,
          data.cell.x + data.cell.width,
          data.cell.y
        );
      }
      // Double underline for final Net Profit row (accounting standard)
      if (idx === finalTotalRowIdx) {
        const bottomY = data.cell.y + data.cell.height;
        doc.setDrawColor(...C.FOREST);
        doc.setLineWidth(0.4);
        doc.line(
          data.cell.x,
          data.cell.y,
          data.cell.x + data.cell.width,
          data.cell.y
        );
        doc.line(
          data.cell.x,
          bottomY - 1.1,
          data.cell.x + data.cell.width,
          bottomY - 1.1
        );
        doc.line(data.cell.x, bottomY, data.cell.x + data.cell.width, bottomY);
      }
    },
    margin: { left: ML, right: ML },
  });

  // Outer Espresso Frame around P&L Table
  const plEndY = doc.lastAutoTable?.finalY ?? curY + 95;
  doc.setDrawColor(...C.ESPRESSO);
  doc.setLineWidth(0.45);
  doc.rect(ML, curY, CW, plEndY - curY);

  curY = plEndY + 9;

  // ── 02: PENGUNGKAPAN MPM (MANAGEMENT-DEFINED PERFORMANCE MEASURES) ────────
  drawSectionHeading(
    doc,
    headingFont,
    "02",
    "UKURAN KINERJA MANAJEMEN (MPM — PSAK 118)",
    ML,
    curY,
    CW
  );
  curY += 12;

  const mpmRisks: RiskLevel[] = [
    summary.gpmEval.risk,
    summary.hppEval.risk,
    summary.aovEval.risk,
    summary.discountEval.risk,
    "LOW",
  ];

  autoTable(doc, {
    startY: curY,
    head: [["Kode", "Indikator Kinerja (MPM)", "Realisasi", "Benchmark", "Status"]],
    body: [
      [
        "MPM-01",
        "Gross Profit Margin (Laba Operasi / Pendapatan Netto)",
        `${summary.gpmPct.toFixed(1)}%`,
        ">= 30.0%",
        summary.gpmEval.label,
      ],
      [
        "MPM-02",
        "Rasio Food Cost / HPP (Total HPP / Pendapatan Netto)",
        `${summary.hppPct.toFixed(1)}%`,
        "<= 45.0%",
        summary.hppEval.label,
      ],
      [
        "MPM-03",
        "Average Order Value (Pendapatan Netto / Transaksi)",
        formatIdr(summary.avgOrderValue),
        ">= Rp 35rb",
        summary.aovEval.label,
      ],
      [
        "MPM-04",
        "Rasio Diskon & Promo (Diskon / Penjualan Bruto)",
        `${summary.discountPct.toFixed(1)}%`,
        "<= 10.0%",
        summary.discountEval.label,
      ],
      [
        "MPM-05",
        "Volume & Kanal Transaksi (Dine-In vs Takeaway)",
        `${summary.txCount} Nota`,
        `${summary.dineInCount} DI / ${summary.takeawayCount} TA`,
        "TERCATAT",
      ],
    ],
    theme: "grid",
    headStyles: {
      font: bodyFont,
      fillColor: C.TERRACOTTA,
      textColor: C.WHITE,
      fontStyle: "bold",
      fontSize: 9.2,
      cellPadding: 3,
      lineColor: C.ESPRESSO,
      lineWidth: 0.25,
    },
    styles: {
      font: bodyFont,
      fontSize: 9,
      cellPadding: 2.6,
      textColor: C.INK_PRIMARY,
      lineColor: C.BORDER,
      lineWidth: 0.2,
    },
    alternateRowStyles: { fillColor: C.CANVAS },
    columnStyles: {
      0: { cellWidth: 19, halign: "center", fontStyle: "bold" },
      1: { cellWidth: 74 },
      2: { cellWidth: 30, halign: "right", fontStyle: "bold" },
      3: { cellWidth: 28, halign: "center" },
      4: { cellWidth: 31, halign: "center", fontStyle: "bold" },
    },
    didParseCell: (data) => {
      if (data.section === "body" && data.column.index === 4) {
        const r = mpmRisks[data.row.index] || "LOW";
        data.cell.styles.fillColor = riskBg(r);
        data.cell.styles.textColor = riskColor(r);
      }
    },
    margin: { left: ML, right: ML },
  });

  const mpmEndY = doc.lastAutoTable?.finalY ?? curY + 55;
  doc.setDrawColor(...C.ESPRESSO);
  doc.setLineWidth(0.45);
  doc.rect(ML, curY, CW, mpmEndY - curY);

  // =========================================================================
  // PAGE 2 — CATATAN EKSEKUTIF + GRAFIK TREN + PROPORSI PRODUK (COHESIVE PAGE)
  // =========================================================================
  doc.addPage();
  curY = 16;

  // ── CATATAN EKSEKUTIF & REKOMENDASI DINAMIS (AUTO-SIZED BOX) ──────────────
  const narrativeLines = [
    `• Profitabilitas: ${summary.gpmEval.summary}`,
    `• Beban Pokok (HPP): ${summary.hppEval.summary}`,
    `• Strategi Prioritas: ${summary.strategicRecommendations[0]}`,
    `• Peluang Pertumbuhan: ${summary.strategicRecommendations[1]}`,
  ].join("\n");

  doc.setFont(bodyFont, "normal");
  doc.setFontSize(8.8);
  const wrappedNotes = doc.splitTextToSize(narrativeLines, CW - 14);
  const boxHeight = Math.max(30, wrappedNotes.length * 4.45 + 14);

  doc.setFillColor(...C.CANVAS);
  doc.setDrawColor(...C.ESPRESSO);
  doc.setLineWidth(0.35);
  doc.roundedRect(ML, curY, CW, boxHeight, 2, 2, "FD");
  doc.setFillColor(...C.TERRACOTTA);
  doc.roundedRect(ML, curY, 3, boxHeight, 1, 1, "F");

  doc.setFont(headingFont, "bold");
  doc.setFontSize(10);
  doc.setTextColor(...C.INK_PRIMARY);
  doc.text("CATATAN EKSEKUTIF & REKOMENDASI AUDIT", ML + 7, curY + 7);

  doc.setFont(bodyFont, "normal");
  doc.setFontSize(8.8);
  doc.setTextColor(...C.INK_SECONDARY);
  doc.text(wrappedNotes, ML + 7, curY + 12.2, { lineHeightFactor: 1.35 });

  curY += boxHeight + 9;

  drawSectionHeading(
    doc,
    headingFont,
    "03",
    "GRAFIK TREN PENDAPATAN NETTO & LABA BERSIH HARIAN",
    ML,
    curY,
    CW
  );
  curY += 11.5;

  const chartLabels = summary.daily.map((d) => d.dateLabel);
  const chartRev = summary.daily.map((d) => d.netRevenue);
  const chartProfit = summary.daily.map((d) => d.netProfit);

  const lineImg = await renderChartToBase64(
    {
      type: "line",
      data: {
        labels: chartLabels.length > 0 ? chartLabels : ["Periode Berjalan"],
        datasets: [
          {
            label: "Pendapatan Netto (Rp)",
            data: chartRev.length > 0 ? chartRev : [0],
            borderColor: "#C8431B",
            backgroundColor: "rgba(200, 67, 27, 0.12)",
            tension: 0.35,
            fill: true,
            borderWidth: 3.5,
            pointRadius: 4.5,
            pointBackgroundColor: "#C8431B",
            pointBorderColor: "#FFFFFF",
            pointBorderWidth: 2,
          },
          {
            label: "Laba Bersih (Rp)",
            data: chartProfit.length > 0 ? chartProfit : [0],
            borderColor: "#145338",
            backgroundColor: "rgba(20, 83, 56, 0.10)",
            tension: 0.35,
            fill: true,
            borderWidth: 3.5,
            pointRadius: 4.5,
            pointBackgroundColor: "#145338",
            pointBorderColor: "#FFFFFF",
            pointBorderWidth: 2,
          },
        ],
      },
      options: {
        plugins: {
          legend: {
            position: "top",
            labels: {
              font: { size: 15, weight: "bold" },
              usePointStyle: true,
              padding: 16,
            },
          },
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { font: { size: 13 }, color: "#4A443F" },
          },
          y: {
            grid: { color: "rgba(24, 20, 18, 0.08)" },
            ticks: {
              font: { size: 13 },
              color: "#4A443F",
              callback: (v) => `Rp ${(Number(v) / 1000).toFixed(0)}rb`,
            },
          },
        },
      },
    },
    1100,
    330
  );

  const lineH = (CW * 330) / 1100;
  doc.addImage(lineImg, "PNG", ML, curY, CW, lineH);
  curY += lineH + 9;

  // Doughnut Chart Top 5 Products
  drawSectionHeading(
    doc,
    headingFont,
    "04",
    "PROPORSI KONTRIBUSI PENDAPATAN PRODUK TERLARIS",
    ML,
    curY,
    CW
  );
  curY += 12;

  const top5 = summary.products.slice(0, 5);
  const othersRev = summary.products
    .slice(5)
    .reduce((acc, p) => acc + p.netRevenue, 0);
  const pieLabels = top5.map((p) => {
    const pct =
      summary.netRevenue > 0
        ? ((p.netRevenue / summary.netRevenue) * 100).toFixed(1)
        : "0.0";
    return `${p.name} (${pct}%)`;
  });
  const pieData = top5.map((p) => p.netRevenue);
  if (othersRev > 0) {
    const pct =
      summary.netRevenue > 0
        ? ((othersRev / summary.netRevenue) * 100).toFixed(1)
        : "0.0";
    pieLabels.push(`Menu Lainnya (${pct}%)`);
    pieData.push(othersRev);
  }

  const pieImg = await renderChartToBase64(
    {
      type: "doughnut",
      data: {
        labels: pieLabels.length > 0 ? pieLabels : ["Belum ada data"],
        datasets: [
          {
            data: pieData.length > 0 ? pieData : [1],
            backgroundColor: [
              "#C8431B",
              "#145338",
              "#C88A1E",
              "#181412",
              "#DA6D46",
              "#A89F97",
            ],
            borderWidth: 3,
            borderColor: "#FFFFFF",
          },
        ],
      },
      options: {
        cutout: "60%",
        plugins: {
          legend: {
            position: "right",
            labels: {
              font: { size: 15, weight: "bold" },
              color: "#181412",
              padding: 16,
              usePointStyle: true,
            },
          },
        },
      },
    },
    1100,
    275
  );

  const pieH = (CW * 275) / 1100;
  doc.addImage(pieImg, "PNG", ML, curY, CW, pieH);
  curY += pieH + 9;

  // =========================================================================
  // PAGE 3 — MATRIKS PROFITABILITAS (ALL 10 ROWS INTACT) + LAMPIRAN TRANSAKSI
  // =========================================================================
  doc.addPage();
  curY = 16;

  // Product Profitability Table (Zero orphan row, widened "Margin" col = 20mm)
  drawSectionHeading(
    doc,
    headingFont,
    "05",
    "MATRIKS PROFITABILITAS PER MENU (TOP 10)",
    ML,
    curY,
    CW
  );
  curY += 11.5;

  const top10Products = summary.products.slice(0, 10);

  autoTable(doc, {
    startY: curY,
    head: [
      [
        "Rank",
        "Nama Menu",
        "Qty",
        "Omzet Netto",
        "Total HPP",
        "Laba Bersih",
        "Margin",
      ],
    ],
    body: top10Products.map((p, idx) => [
      `#${idx + 1}`,
      p.name,
      `${p.qty}`,
      formatIdr(p.netRevenue),
      formatIdr(p.hpp),
      formatIdr(p.netProfit),
      `${(p.marginRatio * 100).toFixed(1)}%`,
    ]),
    theme: "grid",
    headStyles: {
      font: bodyFont,
      fillColor: C.ESPRESSO,
      textColor: C.WHITE,
      fontStyle: "bold",
      fontSize: 8.8,
      cellPadding: 2.6,
      lineColor: C.ESPRESSO,
      lineWidth: 0.25,
    },
    styles: {
      font: bodyFont,
      fontSize: 8.6,
      cellPadding: 2.3,
      textColor: C.INK_PRIMARY,
      lineColor: C.BORDER,
      lineWidth: 0.2,
    },
    alternateRowStyles: { fillColor: C.CANVAS },
    columnStyles: {
      0: { cellWidth: 13, halign: "center", fontStyle: "bold" },
      1: { cellWidth: 51, fontStyle: "bold" },
      2: { cellWidth: 13, halign: "right" },
      3: { cellWidth: 29, halign: "right" },
      4: { cellWidth: 27, halign: "right" },
      5: { cellWidth: 29, halign: "right", fontStyle: "bold" },
      6: { cellWidth: 20, halign: "right", fontStyle: "bold" },
    },
    didParseCell: (data) => {
      if (data.section === "body") {
        const prod = top10Products[data.row.index];
        const isLoss = prod ? prod.netProfit < 0 : false;
        if (data.column.index === 5) {
          data.cell.styles.textColor = isLoss ? C.ROSE : C.FOREST;
        }
        if (data.column.index === 6 && isLoss) {
          data.cell.styles.textColor = C.ROSE;
        }
      }
    },
    margin: { left: ML, right: ML, bottom: 22 },
  });

  const prodEndY = doc.lastAutoTable?.finalY ?? curY + 80;
  doc.setDrawColor(...C.ESPRESSO);
  doc.setLineWidth(0.45);
  doc.rect(ML, curY, CW, prodEndY - curY);

  // Flow directly into Section 06 if enough vertical space (>60mm), else start fresh page
  if (prodEndY + 62 <= PH - 20) {
    curY = prodEndY + 10;
  } else {
    doc.addPage();
    curY = 16;
  }

  drawSectionHeading(
    doc,
    headingFont,
    "06",
    `LAMPIRAN AUDIT TRANSAKSI PENJUALAN (${summary.txCount} NOTA)`,
    ML,
    curY,
    CW
  );
  curY += 11.5;

  const txRows = transactions.map((t, idx) => {
    const gross =
      Number(t.subtotal || 0) > 0
        ? Number(t.subtotal || 0)
        : Math.max(
            0,
            Number(t.total || 0) -
              Number(t.tax || 0) +
              Number(t.discountAmount || 0)
          );
    const disc = Number(t.discountAmount || 0);
    const hpp = Number(t.hppTotal || 0);
    const netRev = Math.max(0, gross - disc);
    const profit = netRev - hpp;

    return [
      String(idx + 1),
      t.orderNumber || "-",
      new Date(t.createdAt).toLocaleDateString("id-ID", {
        day: "2-digit",
        month: "short",
        year: "2-digit",
      }),
      t.customerName || "Pelanggan",
      t.orderType === "dine-in" ? "Dine-In" : "Bungkus",
      formatIdr(netRev),
      formatIdr(hpp),
      formatIdr(profit),
    ];
  });

  autoTable(doc, {
    startY: curY,
    head: [
      [
        "No",
        "No. Nota",
        "Tanggal",
        "Pelanggan",
        "Layanan",
        "Netto (IDR)",
        "HPP (IDR)",
        "Laba (IDR)",
      ],
    ],
    body: txRows,
    foot: [
      [
        "",
        "TOTAL",
        `${summary.txCount} Nota`,
        "",
        "",
        formatIdr(summary.netRevenue),
        formatIdr(summary.totalHpp),
        formatIdr(summary.netProfit),
      ],
    ],
    showHead: "everyPage",
    showFoot: "lastPage",
    theme: "grid",
    headStyles: {
      font: bodyFont,
      fillColor: C.ESPRESSO,
      textColor: C.WHITE,
      fontStyle: "bold",
      fontSize: 8.8,
      cellPadding: 2.8,
      lineColor: C.ESPRESSO,
      lineWidth: 0.25,
    },
    footStyles: {
      font: bodyFont,
      fillColor: C.FOREST_TINT,
      textColor: C.FOREST,
      fontStyle: "bold",
      fontSize: 9,
      cellPadding: 2.8,
      lineColor: C.FOREST,
      lineWidth: 0.35,
    },
    styles: {
      font: bodyFont,
      fontSize: 8.5,
      cellPadding: 2.4,
      textColor: C.INK_PRIMARY,
      lineColor: C.BORDER,
      lineWidth: 0.2,
    },
    alternateRowStyles: { fillColor: C.CANVAS },
    columnStyles: {
      0: { cellWidth: 9, halign: "center" },
      1: { cellWidth: 30, fontStyle: "bold" },
      2: { cellWidth: 20, halign: "center" },
      3: { cellWidth: 27 },
      4: { cellWidth: 21, halign: "center" },
      5: { cellWidth: 25, halign: "right" },
      6: { cellWidth: 25, halign: "right" },
      7: { cellWidth: 25, halign: "right", fontStyle: "bold" },
    },
    didParseCell: (data) => {
      if (data.section === "body" && data.column.index === 7) {
        const txt = String(data.cell.raw || "");
        data.cell.styles.textColor = txt.startsWith("(") ? C.ROSE : C.FOREST;
      }
    },
    margin: { left: ML, right: ML, top: 16, bottom: 22 },
  });

  // ── BLOK PENGESAHAN / TANDA TANGAN RESMI ──────────────────────────────────
  let sigY = (doc.lastAutoTable?.finalY ?? curY + 40) + 14;
  if (sigY + 38 > PH - 18) {
    doc.addPage();
    sigY = 22;
  }

  doc.setFont(bodyFont, "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(...C.INK_SECONDARY);
  doc.text(`Malang, ${printedDateLong}`, PW - ML, sigY, { align: "right" });

  const leftColCenter = ML + CW * 0.25;
  const rightColCenter = ML + CW * 0.75;

  doc.setFont(headingFont, "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(...C.INK_PRIMARY);
  doc.text("Disiapkan Oleh,", leftColCenter, sigY + 7, { align: "center" });
  doc.text("Disetujui Oleh,", rightColCenter, sigY + 7, { align: "center" });

  doc.setFont(bodyFont, "normal");
  doc.setFontSize(8.8);
  doc.setTextColor(...C.INK_MUTED);
  doc.text("Kasir / Administrasi Keuangan", leftColCenter, sigY + 12, {
    align: "center",
  });
  doc.text("Pemilik / Manajemen Kedai Nyamleng", rightColCenter, sigY + 12, {
    align: "center",
  });

  doc.setDrawColor(...C.INK_SECONDARY);
  doc.setLineWidth(0.3);
  doc.line(leftColCenter - 28, sigY + 31, leftColCenter + 28, sigY + 31);
  doc.line(rightColCenter - 28, sigY + 31, rightColCenter + 28, sigY + 31);

  doc.setFont(bodyFont, "bold");
  doc.setFontSize(9);
  doc.setTextColor(...C.INK_PRIMARY);
  doc.text("Administrasi Operasional", leftColCenter, sigY + 36, {
    align: "center",
  });
  doc.text("Pimpinan Kedai Nyamleng", rightColCenter, sigY + 36, {
    align: "center",
  });

  // =========================================================================
  // GLOBAL DYNAMIC FOOTER ON EVERY PAGE (Halaman X dari Y)
  // =========================================================================
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(...C.BORDER);
    doc.setLineWidth(0.3);
    doc.line(ML, PH - 14.5, PW - ML, PH - 14.5);

    doc.setFont(bodyFont, "normal");
    doc.setFontSize(8.2);
    doc.setTextColor(...C.INK_MUTED);
    doc.text(
      `Dokumen Keuangan Resmi — Kedai Nyamleng Malang  |  PSAK 118 (2027) & SAK EMKM  |  ${docNo}`,
      ML,
      PH - 9.5
    );
    doc.setFont(bodyFont, "bold");
    doc.setTextColor(...C.INK_SECONDARY);
    doc.text(`Halaman ${p} dari ${totalPages}`, PW - ML, PH - 9.5, {
      align: "right",
    });
  }

  const reportDate = now.toISOString().split("T")[0];
  doc.save(`Laporan_Keuangan_PSAK118_Kedai_Nyamleng_${reportDate}.pdf`);
}
