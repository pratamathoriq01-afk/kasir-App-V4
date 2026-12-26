import ExcelJS from "exceljs";
import { Transaction } from "@/types";
import { computePsak118Summary } from "./financial-metrics";

const PALETTE = {
  ESPRESSO: "FF181412",
  TERRACOTTA: "FFC8431B",
  FOREST: "FF145338",
  FOREST_TINT: "FFECF5F0",
  WHITE: "FFFFFFFF",
  CANVAS: "FFFAF8F5",
  INK_PRIMARY: "FF181412",
  BORDER_INNER: "FFC8BFB4",
  BORDER_DARK: "FF181412",
};

const ACCOUNTING_IDR = '_-"Rp"* #,##0_-;-"Rp"* (#,##0)_-;_-"Rp"* "-"_-;_-@_-';

function centerAcross(
  ws: ExcelJS.Worksheet,
  rowIdx: number,
  startCol: number,
  endCol: number,
  value: string,
  fillArgb: string,
  font: Partial<ExcelJS.Font>,
  height = 30
) {
  const row = ws.getRow(rowIdx);
  row.height = height;
  for (let c = startCol; c <= endCol; c++) {
    const cell = row.getCell(c);
    cell.value = c === startCol ? value : null;
    cell.alignment = {
      horizontal: "centerContinuous",
      vertical: "middle",
      wrapText: true,
    };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: fillArgb },
    };
    cell.font = { name: "Calibri", ...font };
  }
}

/** Client-side Zero-Merge 12pt PSAK 118 Excel Export Helper */
export async function exportTransactionsToExcel(
  transactions: Transaction[],
  periodLabel: string = "Semua Periode"
) {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Kedai Nyamleng Enterprise POS";
  wb.created = new Date();

  const summary = computePsak118Summary(transactions);

  const ws = wb.addWorksheet("01_Laba_Rugi_PSAK118", {
    views: [{ state: "frozen", ySplit: 5, showGridLines: false }],
  });
  ws.columns = [
    { width: 3.5 },
    { width: 16 },
    { width: 54 },
    { width: 28 },
    { width: 20 },
  ];

  centerAcross(
    ws,
    1,
    2,
    5,
    "KEDAI NYAMLENG MALANG — LAPORAN LABA RUGI (PSAK 118 & SAK EMKM)",
    PALETTE.ESPRESSO,
    { bold: true, size: 15, color: { argb: PALETTE.WHITE } },
    36
  );
  centerAcross(
    ws,
    2,
    2,
    5,
    `Periode: ${periodLabel}  |  Disajikan dalam Rupiah (IDR)`,
    PALETTE.TERRACOTTA,
    { bold: true, size: 12, color: { argb: PALETTE.WHITE } },
    28
  );

  const head = ws.getRow(5);
  head.height = 34;
  head.values = ["", "Kode", "Uraian Pos Laba Rugi", "Jumlah (IDR)", "% Netto"];
  for (let c = 2; c <= 5; c++) {
    const cell = head.getCell(c);
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: PALETTE.ESPRESSO },
    };
    cell.font = {
      name: "Calibri",
      bold: true,
      size: 12,
      color: { argb: PALETTE.WHITE },
    };
    cell.alignment = {
      horizontal: c >= 4 ? "right" : "center",
      vertical: "middle",
      wrapText: true,
    };
    cell.border = {
      top: { style: "medium", color: { argb: PALETTE.BORDER_DARK } },
      bottom: { style: "medium", color: { argb: PALETTE.TERRACOTTA } },
      left: {
        style: c === 2 ? "medium" : "thin",
        color: { argb: PALETTE.BORDER_DARK },
      },
      right: {
        style: c === 5 ? "medium" : "thin",
        color: { argb: PALETTE.BORDER_DARK },
      },
    };
  }

  const rows: Array<[string, string, number, number]> = [
    [
      "4100",
      "Pendapatan Usaha Bruto",
      summary.grossSales,
      summary.netRevenue > 0 ? summary.grossSales / summary.netRevenue : 0,
    ],
    [
      "4110",
      "Dikurangi: Potongan & Voucher Promo",
      -summary.totalDiscount,
      summary.netRevenue > 0 ? -summary.totalDiscount / summary.netRevenue : 0,
    ],
    [
      "",
      "Pendapatan Usaha Netto",
      summary.netRevenue,
      summary.netRevenue > 0 ? 1 : 0,
    ],
    [
      "5100",
      "Beban Pokok Penjualan (HPP)",
      -summary.totalHpp,
      summary.netRevenue > 0 ? summary.totalHpp / summary.netRevenue : 0,
    ],
    [
      "",
      "LABA OPERASI (PSAK 118)",
      summary.operatingProfit,
      summary.netRevenue > 0 ? summary.operatingProfit / summary.netRevenue : 0,
    ],
    [
      "",
      "LABA BERSIH PERIODE BERJALAN",
      summary.netProfit,
      summary.netRevenue > 0 ? summary.netProfit / summary.netRevenue : 0,
    ],
  ];

  rows.forEach((item, idx) => {
    const r = ws.getRow(6 + idx);
    const isFinal = idx === rows.length - 1;
    r.height = isFinal ? 34 : 28;
    r.values = ["", item[0], item[1], item[2], item[3]];
    for (let c = 2; c <= 5; c++) {
      const cell = r.getCell(c);
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: {
          argb: isFinal
            ? PALETTE.FOREST_TINT
            : idx % 2 === 0
            ? PALETTE.WHITE
            : PALETTE.CANVAS,
        },
      };
      cell.font = {
        name: "Calibri",
        bold: isFinal || !item[0],
        size: isFinal ? 13 : 12,
        color: { argb: isFinal ? PALETTE.FOREST : PALETTE.INK_PRIMARY },
      };
      cell.alignment = {
        horizontal: c === 2 ? "center" : c >= 4 ? "right" : "left",
        vertical: "middle",
        wrapText: true,
      };
      cell.border = {
        top: {
          style: "thin",
          color: { argb: isFinal ? PALETTE.FOREST : PALETTE.BORDER_INNER },
        },
        bottom: {
          style: isFinal ? "double" : "thin",
          color: { argb: isFinal ? PALETTE.FOREST : PALETTE.BORDER_INNER },
        },
        left: {
          style: c === 2 ? "medium" : "thin",
          color: { argb: c === 2 ? PALETTE.BORDER_DARK : PALETTE.BORDER_INNER },
        },
        right: {
          style: c === 5 ? "medium" : "thin",
          color: { argb: c === 5 ? PALETTE.BORDER_DARK : PALETTE.BORDER_INNER },
        },
      };
      if (c === 4) cell.numFmt = ACCOUNTING_IDR;
      if (c === 5) cell.numFmt = "0.0%";
    }
  });

  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `Laporan_Keuangan_PSAK118_Kedai_Nyamleng_${new Date()
    .toISOString()
    .split("T")[0]}.xlsx`;
  a.click();
  URL.revokeObjectURL(url);
}
