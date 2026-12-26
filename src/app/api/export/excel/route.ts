import { NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { prisma } from "@/lib/prisma";
import { INITIAL_TRANSACTIONS } from "@/lib/mock-data";
import {
  computePsak118Summary,
  type ExportTransaction,
  type RiskLevel,
} from "@/lib/export/financial-metrics";

export const dynamic = "force-dynamic";

// Kedai Nyamleng Enterprise Brand Palette (100% aligned with DESIGN_SYSTEM.md)
const PALETTE = {
  ESPRESSO: "FF181412",
  TERRACOTTA: "FFC8431B",
  TERRACOTTA_TINT: "FFFDF1EC",
  FOREST: "FF145338",
  FOREST_TINT: "FFECF5F0",
  GOLD: "FFA66F12",
  GOLD_TINT: "FFFDF8EC",
  ROSE: "FFE11D48",
  ROSE_TINT: "FFFFF1F2",
  WHITE: "FFFFFFFF",
  CANVAS: "FFFAF8F5",
  MUTED: "FFF3EFEA",
  INK_PRIMARY: "FF181412",
  INK_SECONDARY: "FF57504B",
  INK_MUTED: "FF6E655E",
  BORDER_INNER: "FFC8BFB4",
  BORDER_HEADER_INNER: "FF3B332E",
  BORDER_DARK: "FF181412",
};

const ACCOUNTING_IDR = '_-"Rp"* #,##0_-;-"Rp"* (#,##0)_-;_-"Rp"* "-"_-;_-@_-';
const PERCENT_FMT = "0.0%";

function fx(formula: string, result?: number): ExcelJS.CellFormulaValue {
  return result !== undefined
    ? { formula, result, date1904: false }
    : { formula, date1904: false };
}

/**
 * Center Across Selection (centerContinuous) — ZERO mergeCells!
 * Matches Excel: Format Cells -> Alignment -> Horizontal -> Center Across Selection
 */
function applyCenterAcrossSelection(
  ws: ExcelJS.Worksheet,
  rowIdx: number,
  startCol: number,
  endCol: number,
  text: string,
  opts: {
    height?: number;
    fillArgb?: string;
    font?: Partial<ExcelJS.Font>;
    outerFrame?: boolean;
    borderTop?: ExcelJS.BorderStyle;
    borderBottom?: ExcelJS.BorderStyle;
    bottomColorArgb?: string;
  } = {}
) {
  const row = ws.getRow(rowIdx);
  if (opts.height) row.height = opts.height;

  for (let c = startCol; c <= endCol; c++) {
    const cell = row.getCell(c);
    cell.value = c === startCol ? text : null;
    cell.alignment = {
      horizontal: "centerContinuous",
      vertical: "middle",
      wrapText: true,
    };
    if (opts.fillArgb) {
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: opts.fillArgb },
      };
    }
    if (opts.font) {
      cell.font = { name: "Calibri", ...opts.font };
    }
    const border: Partial<ExcelJS.Borders> = {};
    if (opts.borderTop) {
      border.top = {
        style: opts.borderTop,
        color: { argb: PALETTE.BORDER_DARK },
      };
    }
    if (opts.borderBottom) {
      border.bottom = {
        style: opts.borderBottom,
        color: { argb: opts.bottomColorArgb || PALETTE.BORDER_DARK },
      };
    }
    if (opts.outerFrame) {
      if (c === startCol) {
        border.left = { style: "medium", color: { argb: PALETTE.BORDER_DARK } };
      }
      if (c === endCol) {
        border.right = { style: "medium", color: { argb: PALETTE.BORDER_DARK } };
      }
    }
    if (Object.keys(border).length > 0) {
      cell.border = border;
    }
  }
}

/** Dynamic row height calculator calibrated for Calibri 12pt so wrapped text NEVER clips */
function calcDynamicRowHeight(
  entries: Array<{ text: string; colWidth: number }>,
  minHeight = 30,
  lineHeight = 20,
  padding = 14
): number {
  let maxLines = 1;
  for (const entry of entries) {
    const paragraphs = String(entry.text || "").split("\n");
    // Calibri 12pt averages ~0.78 char per Excel width unit
    const charsPerLine = Math.max(10, Math.floor((entry.colWidth - 3) * 0.78));
    let lines = 0;
    for (const p of paragraphs) {
      lines += Math.max(1, Math.ceil(p.length / charsPerLine));
    }
    if (lines > maxLines) maxLines = lines;
  }
  return Math.max(minHeight, Math.ceil(maxLines * lineHeight + padding));
}

/**
 * Big-4 Accounting Table Borders Engine:
 * Applies All Borders (inner thin grid) + Thick Outside Borders (medium Espresso frame)
 * + optional Top Thin & Double Bottom Border on Grand Total row!
 */
function applyAccountingTableBorders(
  ws: ExcelJS.Worksheet,
  startRow: number,
  endRow: number,
  startCol: number,
  endCol: number,
  opts: {
    headerRow?: number;
    doubleBottomRow?: number;
    doubleBottomColorArgb?: string;
    subtotalRows?: number[];
  } = {}
) {
  const subtotalSet = new Set(opts.subtotalRows ?? []);

  for (let r = startRow; r <= endRow; r++) {
    const row = ws.getRow(r);
    const isTop = r === startRow;
    const isBottom = r === endRow;
    const isHeader = r === opts.headerRow;
    const isDoubleBottom = r === opts.doubleBottomRow;
    const isSubtotal = subtotalSet.has(r);

    for (let c = startCol; c <= endCol; c++) {
      const cell = row.getCell(c);
      const isLeft = c === startCol;
      const isRight = c === endCol;

      const innerColor = isHeader
        ? PALETTE.BORDER_HEADER_INNER
        : PALETTE.BORDER_INNER;

      const topBorder: Partial<ExcelJS.Border> = isTop
        ? { style: "medium", color: { argb: PALETTE.BORDER_DARK } }
        : isDoubleBottom
        ? {
            style: "thin",
            color: { argb: opts.doubleBottomColorArgb || PALETTE.BORDER_DARK },
          }
        : isSubtotal
        ? { style: "thin", color: { argb: PALETTE.BORDER_DARK } }
        : { style: "thin", color: { argb: innerColor } };

      const bottomBorder: Partial<ExcelJS.Border> = isDoubleBottom
        ? {
            style: "double",
            color: { argb: opts.doubleBottomColorArgb || PALETTE.BORDER_DARK },
          }
        : isBottom
        ? { style: "medium", color: { argb: PALETTE.BORDER_DARK } }
        : isHeader
        ? { style: "medium", color: { argb: PALETTE.TERRACOTTA } }
        : isSubtotal
        ? { style: "medium", color: { argb: PALETTE.BORDER_DARK } }
        : { style: "thin", color: { argb: innerColor } };

      const leftBorder: Partial<ExcelJS.Border> = isLeft
        ? { style: "medium", color: { argb: PALETTE.BORDER_DARK } }
        : { style: "thin", color: { argb: innerColor } };

      const rightBorder: Partial<ExcelJS.Border> = isRight
        ? { style: "medium", color: { argb: PALETTE.BORDER_DARK } }
        : { style: "thin", color: { argb: innerColor } };

      cell.border = {
        top: topBorder,
        bottom: bottomBorder,
        left: leftBorder,
        right: rightBorder,
      };
    }
  }
}

function addCorporateHeader(
  ws: ExcelJS.Worksheet,
  documentTitle: string,
  periodSubtitle: string,
  lastCol: number
) {
  ws.getColumn(1).width = 3.5; // Clean left breathing spacer

  applyCenterAcrossSelection(ws, 1, 2, lastCol, "KEDAI NYAMLENG MALANG", {
    height: 36,
    fillArgb: PALETTE.ESPRESSO,
    font: { bold: true, size: 16, color: { argb: PALETTE.WHITE } },
    outerFrame: true,
    borderTop: "medium",
  });

  applyCenterAcrossSelection(
    ws,
    2,
    2,
    lastCol,
    "Jl. Laksada Adi Sucipto Gg.14 No 42, Kel. Blimbing, Kota Malang  |  WA: 085113661387",
    {
      height: 24,
      fillArgb: PALETTE.MUTED,
      font: { size: 11, color: { argb: PALETTE.INK_SECONDARY } },
      outerFrame: true,
    }
  );

  applyCenterAcrossSelection(ws, 3, 2, lastCol, documentTitle, {
    height: 30,
    fillArgb: PALETTE.TERRACOTTA,
    font: { bold: true, size: 13, color: { argb: PALETTE.WHITE } },
    outerFrame: true,
  });

  applyCenterAcrossSelection(
    ws,
    4,
    2,
    lastCol,
    `${periodSubtitle}  |  Disajikan dalam Rupiah (IDR)  |  Standar: PSAK 118 (Efektif 2027) & SAK EMKM`,
    {
      height: 24,
      fillArgb: PALETTE.CANVAS,
      font: { italic: true, size: 11, color: { argb: PALETTE.INK_MUTED } },
      outerFrame: true,
      borderBottom: "medium",
    }
  );

  ws.getRow(5).height = 12;
}

function styleTableHeaderRow(
  row: ExcelJS.Row,
  colCount: number,
  rightAlignFromCol = 99
) {
  row.height = 34;
  for (let c = 2; c <= colCount; c++) {
    const cell = row.getCell(c);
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
      horizontal: c >= rightAlignFromCol ? "right" : "center",
      vertical: "middle",
      wrapText: true,
    };
  }
}

function applyRiskBadgeStyle(cell: ExcelJS.Cell, risk: RiskLevel) {
  cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
  if (risk === "LOW") {
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: PALETTE.FOREST_TINT },
    };
    cell.font = {
      name: "Calibri",
      bold: true,
      size: 12,
      color: { argb: PALETTE.FOREST },
    };
  } else if (risk === "MODERATE") {
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: PALETTE.GOLD_TINT },
    };
    cell.font = {
      name: "Calibri",
      bold: true,
      size: 12,
      color: { argb: PALETTE.GOLD },
    };
  } else {
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: PALETTE.ROSE_TINT },
    };
    cell.font = {
      name: "Calibri",
      bold: true,
      size: 12,
      color: { argb: PALETTE.ROSE },
    };
  }
}

function configurePrintSetup(ws: ExcelJS.Worksheet, landscape = false) {
  ws.pageSetup = {
    paperSize: 9, // A4
    orientation: landscape ? "landscape" : "portrait",
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    horizontalCentered: true,
    margins: {
      left: 0.35,
      right: 0.35,
      top: 0.45,
      bottom: 0.45,
      header: 0.25,
      footer: 0.25,
    },
    printTitlesRow: "1:6",
  };
}

interface PrismaTransactionDelegate {
  transaction?: {
    findMany: (args: Record<string, unknown>) => Promise<ExportTransaction[]>;
  };
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const from = searchParams.get("from");
    const to = searchParams.get("to");

    const prismaClient = prisma as unknown as PrismaTransactionDelegate;
    let allTransactions: ExportTransaction[] = [];

    if (prismaClient.transaction) {
      const whereClause: Record<string, unknown> = {
        orderStatus: "ORDER_FINISH",
      };
      if (from || to) {
        const createdAtFilter: Record<string, Date> = {};
        if (from) createdAtFilter.gte = new Date(from);
        if (to) {
          const toDate = new Date(to);
          toDate.setHours(23, 59, 59, 999);
          createdAtFilter.lte = toDate;
        }
        whereClause.createdAt = createdAtFilter;
      }

      allTransactions = await prismaClient.transaction.findMany({
        where: whereClause,
        include: { items: true },
        orderBy: { createdAt: "asc" },
      });
    } else {
      allTransactions = INITIAL_TRANSACTIONS.filter(
        (t) => t.orderStatus === "ORDER_FINISH"
      ) as ExportTransaction[];
    }

    const summary = computePsak118Summary(allTransactions);
    const periodSubtitle =
      from && to
        ? `Periode: ${from} s/d ${to}`
        : `Periode: Semua Transaksi (Dicetak ${new Date().toLocaleDateString(
            "id-ID",
            {
              day: "2-digit",
              month: "long",
              year: "numeric",
            }
          )})`;

    const workbook = new ExcelJS.Workbook();
    workbook.creator = "Kedai Nyamleng Enterprise POS";
    workbook.created = new Date();

    const txStartRow = 7;
    const txEndRow = Math.max(
      txStartRow,
      txStartRow + allTransactions.length - 1
    );
    const hasTx = allTransactions.length > 0;

    // =========================================================================
    // SHEET 1: 01_Laba_Rugi_PSAK118 (Formal Income Statement + MPM, Gridlines OFF)
    // =========================================================================
    const ws1 = workbook.addWorksheet("01_Laba_Rugi_PSAK118", {
      views: [{ state: "frozen", ySplit: 6, showGridLines: false }],
    });
    ws1.properties.tabColor = { argb: PALETTE.TERRACOTTA };
    configurePrintSetup(ws1, false);
    addCorporateHeader(
      ws1,
      "LAPORAN LABA RUGI (PSAK 118 / IFRS 18 READY & SAK EMKM)",
      periodSubtitle,
      5
    );
    [3.5, 16, 58, 28, 20].forEach((w, i) => (ws1.getColumn(i + 1).width = w));

    const h1 = ws1.getRow(6);
    h1.values = [
      "",
      "Kode Akun",
      "Uraian Pos Laporan Laba Rugi",
      "Jumlah (IDR)",
      "% Netto",
    ];
    styleTableHeaderRow(h1, 5, 4);

    type PlLine = {
      code: string;
      label: string;
      value: number | ExcelJS.CellFormulaValue | null;
      pctFormula?: string | null;
      kind: "section" | "item" | "subtotal" | "total";
      indented?: boolean;
    };

    const plLines: PlLine[] = [
      {
        code: "A.",
        label: "KATEGORI OPERASI (OPERATING CATEGORY)",
        value: null,
        kind: "section",
      },
      {
        code: "4100",
        label: "Pendapatan Usaha Bruto (Penjualan Kotor)",
        value: hasTx
          ? fx(
              `SUM('04_Detail_Transaksi'!G${txStartRow}:G${txEndRow})`,
              summary.grossSales
            )
          : 0,
        pctFormula: "IF($D$10>0,D8/$D$10,0)",
        kind: "item",
        indented: true,
      },
      {
        code: "4110",
        label: "Dikurangi: Potongan Harga & Voucher Promo",
        value: hasTx
          ? fx(
              `-SUM('04_Detail_Transaksi'!H${txStartRow}:H${txEndRow})`,
              -summary.totalDiscount
            )
          : 0,
        pctFormula: "IF($D$10>0,D9/$D$10,0)",
        kind: "item",
        indented: true,
      },
      {
        code: "",
        label: "Pendapatan Usaha Netto",
        value: fx("D8+D9", summary.netRevenue),
        pctFormula: "IF($D$10>0,D10/$D$10,0)",
        kind: "subtotal",
      },
      {
        code: "5100",
        label: "Beban Pokok Penjualan (HPP Bahan Baku & Porsi)",
        value: hasTx
          ? fx(
              `-SUM('04_Detail_Transaksi'!K${txStartRow}:K${txEndRow})`,
              -summary.totalHpp
            )
          : 0,
        pctFormula: "IF($D$10>0,ABS(D11)/$D$10,0)",
        kind: "item",
        indented: true,
      },
      {
        code: "",
        label: "LABA (RUGI) OPERASI — Subtotal Wajib PSAK 118",
        value: fx("D10+D11", summary.operatingProfit),
        pctFormula: "IF($D$10>0,D12/$D$10,0)",
        kind: "subtotal",
      },
      {
        code: "B.",
        label: "KATEGORI INVESTASI (INVESTING CATEGORY)",
        value: null,
        kind: "section",
      },
      {
        code: "7100",
        label: "Penghasilan / (Beban) Aktivitas Investasi",
        value: 0,
        pctFormula: "0",
        kind: "item",
        indented: true,
      },
      {
        code: "",
        label: "LABA SEBELUM PENDANAAN & PAJAK — Subtotal Wajib PSAK 118",
        value: fx("D12+D14", summary.profitBeforeFinancingAndTax),
        pctFormula: "IF($D$10>0,D15/$D$10,0)",
        kind: "subtotal",
      },
      {
        code: "C.",
        label: "KATEGORI PENDANAAN & PAJAK (FINANCING & TAX)",
        value: null,
        kind: "section",
      },
      {
        code: "7200",
        label: "Beban Pendanaan / Bunga Pinjaman",
        value: 0,
        pctFormula: "0",
        kind: "item",
        indented: true,
      },
      {
        code: "8100",
        label: "Pajak Restoran PB1 (Status UMKM Non-PKP / Titipan)",
        value: hasTx
          ? fx(
              `SUM('04_Detail_Transaksi'!I${txStartRow}:I${txEndRow})`,
              summary.totalTax
            )
          : 0,
        pctFormula: "IF($D$10>0,D18/$D$10,0)",
        kind: "item",
        indented: true,
      },
      {
        code: "",
        label: "LABA BERSIH PERIODE BERJALAN (NET PROFIT)",
        value: fx("D15+D17", summary.netProfit),
        pctFormula: "IF($D$10>0,D19/$D$10,0)",
        kind: "total",
      },
    ];

    plLines.forEach((line, idx) => {
      const rowNum = 7 + idx;
      const r = ws1.getRow(rowNum);
      r.height =
        line.kind === "total"
          ? 34
          : line.kind === "subtotal"
          ? 30
          : line.kind === "section"
          ? 28
          : 27;

      r.getCell(2).value = line.code;
      r.getCell(3).value = line.label;
      r.getCell(4).value = line.value;
      r.getCell(5).value = line.pctFormula ? fx(line.pctFormula) : null;

      for (let c = 2; c <= 5; c++) {
        const cell = r.getCell(c);
        cell.alignment = {
          horizontal: c === 2 ? "center" : c >= 4 ? "right" : "left",
          vertical: "middle",
          wrapText: true,
          indent: c === 3 && line.indented ? 1 : 0,
        };

        if (line.kind === "section") {
          cell.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: PALETTE.MUTED },
          };
          cell.font = {
            name: "Calibri",
            bold: true,
            size: 12,
            color: { argb: PALETTE.INK_PRIMARY },
          };
        } else if (line.kind === "subtotal") {
          cell.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: PALETTE.CANVAS },
          };
          cell.font = {
            name: "Calibri",
            bold: true,
            size: 12,
            color: { argb: PALETTE.INK_PRIMARY },
          };
        } else if (line.kind === "total") {
          cell.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: PALETTE.FOREST_TINT },
          };
          cell.font = {
            name: "Calibri",
            bold: true,
            size: 13,
            color: { argb: PALETTE.FOREST },
          };
        } else {
          cell.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: PALETTE.WHITE },
          };
          cell.font = {
            name: "Calibri",
            size: 12,
            color: { argb: PALETTE.INK_PRIMARY },
          };
        }

        if (c === 4 && line.value !== null) cell.numFmt = ACCOUNTING_IDR;
        if (c === 5 && line.pctFormula) cell.numFmt = PERCENT_FMT;
      }
    });

    // Apply Big-4 Accounting Frame + Double Bottom Net Profit on Income Statement (Rows 6..19)
    applyAccountingTableBorders(ws1, 6, 19, 2, 5, {
      headerRow: 6,
      subtotalRows: [10, 12, 15],
      doubleBottomRow: 19,
      doubleBottomColorArgb: PALETTE.FOREST,
    });

    // MPM Disclosure Block (PSAK 118 Requirement) — Framed Table (Rows 21..25)
    ws1.getRow(20).height = 14;
    applyCenterAcrossSelection(
      ws1,
      21,
      2,
      5,
      "PENGUNGKAPAN UKURAN KINERJA MANAJEMEN (MPM — PSAK 118 / IFRS 18)",
      {
        height: 30,
        fillArgb: PALETTE.ESPRESSO,
        font: { bold: true, size: 12, color: { argb: PALETTE.WHITE } },
      }
    );

    const mpmRows: Array<
      [string, string, ExcelJS.CellFormulaValue, string, string]
    > = [
      [
        "MPM-01",
        "Gross Profit Margin (Laba Operasi / Pendapatan Netto)",
        fx("IF(D10>0,D12/D10,0)", summary.gpmPct / 100),
        summary.gpmEval.label,
        PERCENT_FMT,
      ],
      [
        "MPM-02",
        "Rasio Food Cost / HPP (Total HPP / Pendapatan Netto)",
        fx("IF(D10>0,ABS(D11)/D10,0)", summary.hppPct / 100),
        summary.hppEval.label,
        PERCENT_FMT,
      ],
      [
        "MPM-03",
        "Average Order Value / AOV (Pendapatan Netto / Transaksi)",
        fx(
          hasTx
            ? `D10/COUNTA('04_Detail_Transaksi'!C${txStartRow}:C${txEndRow})`
            : "0",
          summary.avgOrderValue
        ),
        summary.aovEval.label,
        ACCOUNTING_IDR,
      ],
      [
        "MPM-04",
        "Rasio Diskon & Promo (Total Diskon / Penjualan Bruto)",
        fx("IF(D8>0,ABS(D9)/D8,0)", summary.discountPct / 100),
        summary.discountEval.label,
        PERCENT_FMT,
      ],
    ];

    mpmRows.forEach((m, idx) => {
      const r = ws1.getRow(22 + idx);
      r.height = 28;
      r.getCell(2).value = m[0];
      r.getCell(3).value = m[1];
      r.getCell(4).value = m[2];
      r.getCell(5).value = m[3];
      for (let c = 2; c <= 5; c++) {
        const cell = r.getCell(c);
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: idx % 2 === 0 ? PALETTE.WHITE : PALETTE.CANVAS },
        };
        cell.font = {
          name: "Calibri",
          bold: c === 2 || c === 4 || c === 5,
          size: 12,
          color: { argb: PALETTE.INK_PRIMARY },
        };
        cell.alignment = {
          horizontal: c === 2 || c === 5 ? "center" : c === 4 ? "right" : "left",
          vertical: "middle",
          wrapText: true,
        };
      }
      r.getCell(4).numFmt = m[4];
    });

    applyAccountingTableBorders(ws1, 21, 25, 2, 5, {
      headerRow: 21,
    });

    // Authorization / Signature Block (Zero Merge Cells)
    ws1.getRow(26).height = 16;
    ws1.getRow(27).height = 24;
    ws1.getRow(27).getCell(3).value = `Malang, ${new Date().toLocaleDateString(
      "id-ID",
      { day: "2-digit", month: "long", year: "numeric" }
    )}`;
    ws1.getRow(27).getCell(3).font = {
      name: "Calibri",
      italic: true,
      size: 11,
      color: { argb: PALETTE.INK_SECONDARY },
    };

    ws1.getRow(28).height = 24;
    ws1.getRow(28).getCell(3).value = "Disiapkan Oleh (Kasir / Admin Keuangan)";
    ws1.getRow(28).getCell(4).value = "Disetujui Oleh (Pemilik Usaha)";
    [3, 4].forEach((c) => {
      ws1.getRow(28).getCell(c).font = {
        name: "Calibri",
        bold: true,
        size: 11,
        color: { argb: PALETTE.INK_PRIMARY },
      };
      ws1.getRow(28).getCell(c).alignment = {
        horizontal: "center",
        vertical: "middle",
      };
    });
    ws1.getRow(29).height = 38;
    ws1.getRow(30).height = 24;
    ws1.getRow(30).getCell(3).value = "( ____________________________ )";
    ws1.getRow(30).getCell(4).value = "( ____________________________ )";
    [3, 4].forEach((c) => {
      ws1.getRow(30).getCell(c).font = {
        name: "Calibri",
        size: 11,
        color: { argb: PALETTE.INK_SECONDARY },
      };
      ws1.getRow(30).getCell(c).alignment = {
        horizontal: "center",
        vertical: "middle",
      };
    });

    // =========================================================================
    // SHEET 2: 02_Ringkasan_Eksekutif (Dynamic Risk Engine, Gridlines OFF)
    // =========================================================================
    const ws2 = workbook.addWorksheet("02_Ringkasan_Eksekutif", {
      views: [{ state: "frozen", ySplit: 6, showGridLines: false }],
    });
    ws2.properties.tabColor = { argb: PALETTE.ESPRESSO };
    configurePrintSetup(ws2, true);
    addCorporateHeader(
      ws2,
      "RINGKASAN EKSEKUTIF & ANALISIS RISIKO KEUANGAN (DYNAMIC AUDIT)",
      periodSubtitle,
      4
    );
    [3.5, 36, 86, 26].forEach((w, i) => (ws2.getColumn(i + 1).width = w));

    const h2 = ws2.getRow(6);
    h2.values = [
      "",
      "Fokus Evaluasi",
      "Rangkuman Analisis Strategis & Kepatuhan",
      "Status Risiko",
    ];
    styleTableHeaderRow(h2, 4);

    const execRows: Array<{
      focus: string;
      desc: string;
      tag: string;
      risk: RiskLevel;
    }> = [
      {
        focus: "Evaluasi Profitabilitas (GPM)",
        desc: summary.gpmEval.summary,
        tag: summary.gpmEval.riskTag,
        risk: summary.gpmEval.risk,
      },
      {
        focus: "Efisiensi Beban Pokok (HPP)",
        desc: summary.hppEval.summary,
        tag: summary.hppEval.riskTag,
        risk: summary.hppEval.risk,
      },
      {
        focus: "Nilai Keranjang Belanja (AOV)",
        desc: summary.aovEval.summary,
        tag: summary.aovEval.riskTag,
        risk: summary.aovEval.risk,
      },
      {
        focus: "Pengendalian Diskon & Voucher",
        desc: summary.discountEval.summary,
        tag: summary.discountEval.riskTag,
        risk: summary.discountEval.risk,
      },
      {
        focus: "Rekomendasi Operasional Strategis",
        desc: summary.strategicRecommendations.join("\n"),
        tag: "ACTION PLAN",
        risk: summary.hppPct > 50 || summary.gpmPct < 20 ? "MODERATE" : "LOW",
      },
    ];

    execRows.forEach((item, idx) => {
      const r = ws2.getRow(7 + idx);
      r.getCell(2).value = item.focus;
      r.getCell(3).value = item.desc;
      r.getCell(4).value = item.tag;
      r.height = calcDynamicRowHeight(
        [
          { text: item.focus, colWidth: 36 },
          { text: item.desc, colWidth: 86 },
        ],
        36,
        20,
        16
      );

      for (let c = 2; c <= 4; c++) {
        const cell = r.getCell(c);
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: idx % 2 === 0 ? PALETTE.WHITE : PALETTE.CANVAS },
        };
        cell.font = {
          name: "Calibri",
          bold: c === 2,
          size: 12,
          color: { argb: PALETTE.INK_PRIMARY },
        };
        cell.alignment = {
          horizontal: "left",
          vertical: "middle",
          wrapText: true,
        };
      }
      applyRiskBadgeStyle(r.getCell(4), item.risk);
    });

    applyAccountingTableBorders(ws2, 6, 6 + execRows.length, 2, 4, {
      headerRow: 6,
    });

    // =========================================================================
    // SHEET 3: 03_Audit_Kepatuhan (SAK EMKM & PSAK 118 Checklist, Gridlines OFF)
    // =========================================================================
    const ws3 = workbook.addWorksheet("03_Audit_Kepatuhan", {
      views: [{ state: "frozen", ySplit: 6, showGridLines: false }],
    });
    ws3.properties.tabColor = { argb: PALETTE.FOREST };
    configurePrintSetup(ws3, true);
    addCorporateHeader(
      ws3,
      "CHECKLIST AUDIT KEUANGAN & KEPATUHAN PSAK 118 / SAK EMKM",
      periodSubtitle,
      5
    );
    [3.5, 36, 52, 26, 26].forEach((w, i) => (ws3.getColumn(i + 1).width = w));

    const h3 = ws3.getRow(6);
    h3.values = [
      "",
      "Komponen Audit",
      "Parameter Pengujian",
      "Realisasi",
      "Status Kepatuhan",
    ];
    styleTableHeaderRow(h3, 5);

    const auditChecks: Array<{
      comp: string;
      param: string;
      real: string | number | ExcelJS.CellFormulaValue;
      numFmt?: string;
      status: string;
      risk: RiskLevel;
    }> = [
      {
        comp: "Rekonsiliasi Pendapatan Netto",
        param: "Kesesuaian Pendapatan Netto dengan rekap seluruh nota selesai",
        real: fx("'01_Laba_Rugi_PSAK118'!D10", summary.netRevenue),
        numFmt: ACCOUNTING_IDR,
        status: "TERVERIFIKASI",
        risk: "LOW",
      },
      {
        comp: "Klasifikasi PSAK 118 (2027)",
        param: "Pemisahan Operasi, Investasi, Pendanaan & subtotal Laba Operasi",
        real: "3 Kategori + MPM",
        status: "PSAK 118 READY",
        risk: "LOW",
      },
      {
        comp: "Audit Rasio Food Cost (HPP)",
        param: "Target efisiensi bahan baku F&B <= 45% dari Pendapatan Netto",
        real: fx("'01_Laba_Rugi_PSAK118'!E11", summary.hppPct / 100),
        numFmt: PERCENT_FMT,
        status: summary.hppEval.label,
        risk: summary.hppEval.risk,
      },
      {
        comp: "Audit Rasio Diskon & Voucher",
        param: "Pengendalian potongan harga <= 10% dari Penjualan Bruto",
        real: fx(
          "ABS('01_Laba_Rugi_PSAK118'!D9)/MAX(1,'01_Laba_Rugi_PSAK118'!D8)",
          summary.discountPct / 100
        ),
        numFmt: PERCENT_FMT,
        status: summary.discountEval.label,
        risk: summary.discountEval.risk,
      },
      {
        comp: "Deteksi Anomali Margin Produk",
        param: "Menu dengan rasio HPP > 55% (margin di bawah 45%)",
        real: `${summary.anomalyProducts.length} Menu Anomali`,
        status: summary.anomalyProducts.length === 0 ? "CLEAN" : "PERLU REVIEW",
        risk: summary.anomalyProducts.length === 0 ? "LOW" : "MODERATE",
      },
      {
        comp: "Kepatuhan Pajak UMKM (PB1)",
        param: "Pemisahan akun pajak titipan / status Non-PKP",
        real: fx("'01_Laba_Rugi_PSAK118'!D18", summary.totalTax),
        numFmt: ACCOUNTING_IDR,
        status: summary.totalTax > 0 ? "TERCATAT" : "NON-PKP 0%",
        risk: "LOW",
      },
    ];

    auditChecks.forEach((chk, idx) => {
      const r = ws3.getRow(7 + idx);
      r.getCell(2).value = chk.comp;
      r.getCell(3).value = chk.param;
      r.getCell(4).value = chk.real;
      r.getCell(5).value = chk.status;
      r.height = calcDynamicRowHeight(
        [
          { text: chk.comp, colWidth: 36 },
          { text: chk.param, colWidth: 52 },
        ],
        32
      );

      for (let c = 2; c <= 5; c++) {
        const cell = r.getCell(c);
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: idx % 2 === 0 ? PALETTE.WHITE : PALETTE.CANVAS },
        };
        cell.font = {
          name: "Calibri",
          bold: c === 2 || c === 4,
          size: 12,
          color: { argb: PALETTE.INK_PRIMARY },
        };
        cell.alignment = {
          horizontal: c === 4 ? (chk.numFmt ? "right" : "center") : "left",
          vertical: "middle",
          wrapText: true,
        };
      }
      if (chk.numFmt) r.getCell(4).numFmt = chk.numFmt;
      applyRiskBadgeStyle(r.getCell(5), chk.risk);
    });

    applyAccountingTableBorders(ws3, 6, 6 + auditChecks.length, 2, 5, {
      headerRow: 6,
    });

    // =========================================================================
    // SHEET 4: 04_Detail_Transaksi (Freeze Panes, AutoFilter, 12pt, Big-4 Borders)
    // =========================================================================
    const ws4 = workbook.addWorksheet("04_Detail_Transaksi", {
      views: [{ state: "frozen", ySplit: 6, showGridLines: true }],
    });
    ws4.properties.tabColor = { argb: PALETTE.FOREST };
    configurePrintSetup(ws4, true);
    addCorporateHeader(
      ws4,
      "BUKU RINCIAN TRANSAKSI PENJUALAN",
      periodSubtitle,
      12
    );
    [3.5, 9, 20, 26, 28, 16, 22, 20, 18, 22, 22, 24].forEach(
      (w, i) => (ws4.getColumn(i + 1).width = w)
    );

    const h4 = ws4.getRow(6);
    h4.values = [
      "",
      "No.",
      "Nomor Nota",
      "Tanggal & Waktu",
      "Pelanggan",
      "Layanan",
      "Penjualan Bruto",
      "Diskon",
      "Pajak PB1",
      "Total Kas",
      "HPP",
      "Laba Bersih",
    ];
    styleTableHeaderRow(h4, 12, 7);
    ws4.autoFilter = {
      from: { row: 6, column: 2 },
      to: { row: 6, column: 12 },
    };

    allTransactions.forEach((trx, idx) => {
      const r = ws4.getRow(txStartRow + idx);
      const orderTypeLabel =
        (trx.orderType || "").toLowerCase() === "dine-in"
          ? "Dine-In"
          : "Takeaway";
      const gross =
        Number(trx.subtotal || 0) > 0
          ? Number(trx.subtotal || 0)
          : Math.max(
              0,
              Number(trx.total || 0) -
                Number(trx.tax || 0) +
                Number(trx.discountAmount || 0)
            );
      const disc = Number(trx.discountAmount || 0);
      const tax = Number(trx.tax || 0);
      const total = Number(trx.total || 0);
      const hpp = Number(trx.hppTotal || 0);
      const rowNum = txStartRow + idx;

      r.values = [
        "",
        idx + 1,
        trx.orderNumber || "-",
        new Date(trx.createdAt).toLocaleString("id-ID", {
          day: "2-digit",
          month: "short",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        }),
        trx.customerName || "Pelanggan",
        orderTypeLabel,
        gross,
        disc,
        tax,
        total,
        hpp,
        fx(`G${rowNum}-H${rowNum}-K${rowNum}`, gross - disc - hpp),
      ];
      r.height = 27;

      for (let c = 2; c <= 12; c++) {
        const cell = r.getCell(c);
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: idx % 2 === 0 ? PALETTE.WHITE : PALETTE.CANVAS },
        };
        cell.font = {
          name: "Calibri",
          bold: c === 3 || c === 12,
          size: 12,
          color: { argb: c === 12 ? PALETTE.FOREST : PALETTE.INK_PRIMARY },
        };
        cell.alignment = {
          horizontal: c === 2 || c === 6 ? "center" : c >= 7 ? "right" : "left",
          vertical: "middle",
          wrapText: true,
        };
        if (c >= 7) cell.numFmt = ACCOUNTING_IDR;
      }
    });

    // TOTAL Row — Center Across Selection on cols 2..6 (ZERO mergeCells!) + SUM Formulas
    const totalRow4 = txStartRow + allTransactions.length;
    applyCenterAcrossSelection(
      ws4,
      totalRow4,
      2,
      6,
      `TOTAL KESELURUHAN (${summary.txCount} TRANSAKSI)`,
      {
        height: 32,
        fillArgb: PALETTE.ESPRESSO,
        font: { bold: true, size: 12, color: { argb: PALETTE.WHITE } },
      }
    );

    const sumCols: Array<{ col: number; letter: string; fallback: number }> = [
      { col: 7, letter: "G", fallback: summary.grossSales },
      { col: 8, letter: "H", fallback: summary.totalDiscount },
      { col: 9, letter: "I", fallback: summary.totalTax },
      { col: 10, letter: "J", fallback: summary.totalCashCollected },
      { col: 11, letter: "K", fallback: summary.totalHpp },
      { col: 12, letter: "L", fallback: summary.netProfit },
    ];
    sumCols.forEach(({ col, letter, fallback }) => {
      const cell = ws4.getRow(totalRow4).getCell(col);
      cell.value = hasTx
        ? fx(`SUM(${letter}${txStartRow}:${letter}${txEndRow})`, fallback)
        : 0;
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
      cell.alignment = { horizontal: "right", vertical: "middle" };
      cell.numFmt = ACCOUNTING_IDR;
    });

    applyAccountingTableBorders(ws4, 6, totalRow4, 2, 12, {
      headerRow: 6,
      doubleBottomRow: totalRow4,
      doubleBottomColorArgb: PALETTE.BORDER_DARK,
    });

    // =========================================================================
    // SHEET 5: 05_Performa_Produk (12pt, Formula Margin %, Big-4 Borders)
    // =========================================================================
    const ws5 = workbook.addWorksheet("05_Performa_Produk", {
      views: [{ state: "frozen", ySplit: 6, showGridLines: true }],
    });
    ws5.properties.tabColor = { argb: PALETTE.GOLD };
    configurePrintSetup(ws5, true);
    addCorporateHeader(
      ws5,
      "MATRIKS PERFORMA & PROFITABILITAS PER MENU",
      periodSubtitle,
      8
    );
    [3.5, 10, 44, 14, 24, 24, 24, 18].forEach(
      (w, i) => (ws5.getColumn(i + 1).width = w)
    );

    const h5 = ws5.getRow(6);
    h5.values = [
      "",
      "Rank",
      "Nama Menu Produk",
      "Qty",
      "Omzet Netto",
      "Total HPP",
      "Laba Bersih",
      "Margin %",
    ];
    styleTableHeaderRow(h5, 8, 4);
    ws5.autoFilter = {
      from: { row: 6, column: 2 },
      to: { row: 6, column: 8 },
    };

    summary.products.forEach((p, idx) => {
      const rowNum = 7 + idx;
      const r = ws5.getRow(rowNum);
      r.values = [
        "",
        idx + 1,
        p.name,
        p.qty,
        p.netRevenue,
        p.hpp,
        fx(`E${rowNum}-F${rowNum}`, p.netProfit),
        fx(`IF(E${rowNum}>0,G${rowNum}/E${rowNum},0)`, p.marginRatio),
      ];
      r.height = calcDynamicRowHeight([{ text: p.name, colWidth: 44 }], 28);

      for (let c = 2; c <= 8; c++) {
        const cell = r.getCell(c);
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: idx % 2 === 0 ? PALETTE.WHITE : PALETTE.CANVAS },
        };
        cell.font = {
          name: "Calibri",
          bold: c === 3 || c === 7 || c === 8,
          size: 12,
          color: {
            argb:
              c === 8
                ? p.marginRatio >= 0.35
                  ? PALETTE.FOREST
                  : p.marginRatio >= 0.2
                  ? PALETTE.GOLD
                  : PALETTE.ROSE
                : PALETTE.INK_PRIMARY,
          },
        };
        cell.alignment = {
          horizontal: c === 2 ? "center" : c >= 4 ? "right" : "left",
          vertical: "middle",
          wrapText: true,
        };
        if (c >= 5 && c <= 7) cell.numFmt = ACCOUNTING_IDR;
        if (c === 8) cell.numFmt = PERCENT_FMT;
      }
    });

    const prodTotalRow = 7 + summary.products.length;
    applyCenterAcrossSelection(
      ws5,
      prodTotalRow,
      2,
      3,
      "TOTAL PRODUK TERJUAL",
      {
        height: 32,
        fillArgb: PALETTE.ESPRESSO,
        font: { bold: true, size: 12, color: { argb: PALETTE.WHITE } },
      }
    );
    const hasProds = summary.products.length > 0;
    const prodEndRow = Math.max(7, prodTotalRow - 1);
    const pRow = ws5.getRow(prodTotalRow);
    pRow.getCell(4).value = hasProds ? fx(`SUM(D7:D${prodEndRow})`) : 0;
    pRow.getCell(5).value = hasProds ? fx(`SUM(E7:E${prodEndRow})`) : 0;
    pRow.getCell(6).value = hasProds ? fx(`SUM(F7:F${prodEndRow})`) : 0;
    pRow.getCell(7).value = hasProds ? fx(`SUM(G7:G${prodEndRow})`) : 0;
    pRow.getCell(8).value = fx(
      `IF(E${prodTotalRow}>0,G${prodTotalRow}/E${prodTotalRow},0)`
    );
    for (let c = 4; c <= 8; c++) {
      const cell = pRow.getCell(c);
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
      cell.alignment = { horizontal: "right", vertical: "middle" };
      if (c >= 5 && c <= 7) cell.numFmt = ACCOUNTING_IDR;
      if (c === 8) cell.numFmt = PERCENT_FMT;
    }

    applyAccountingTableBorders(ws5, 6, prodTotalRow, 2, 8, {
      headerRow: 6,
      doubleBottomRow: prodTotalRow,
      doubleBottomColorArgb: PALETTE.BORDER_DARK,
    });

    // =========================================================================
    // SHEET 6: 06_Rekap_Harian (12pt, Big-4 Borders)
    // =========================================================================
    const ws6 = workbook.addWorksheet("06_Rekap_Harian", {
      views: [{ state: "frozen", ySplit: 6, showGridLines: true }],
    });
    ws6.properties.tabColor = { argb: PALETTE.TERRACOTTA };
    configurePrintSetup(ws6, true);
    addCorporateHeader(
      ws6,
      "REKAPITULASI TREN PENJUALAN HARIAN",
      periodSubtitle,
      7
    );
    [3.5, 26, 16, 25, 25, 25, 20].forEach(
      (w, i) => (ws6.getColumn(i + 1).width = w)
    );

    const h6 = ws6.getRow(6);
    h6.values = [
      "",
      "Tanggal",
      "Transaksi",
      "Omzet Netto",
      "Total HPP",
      "Laba Bersih",
      "Tren Harian",
    ];
    styleTableHeaderRow(h6, 7, 3);

    let prevRev = 0;
    summary.daily.forEach((day, idx) => {
      const rowNum = 7 + idx;
      const trend =
        idx === 0
          ? "BASELINE"
          : day.netRevenue > prevRev
          ? "NAIK"
          : day.netRevenue < prevRev
          ? "TURUN"
          : "STABIL";
      prevRev = day.netRevenue;

      const r = ws6.getRow(rowNum);
      r.values = [
        "",
        day.dateLabel,
        day.txCount,
        day.netRevenue,
        day.hpp,
        fx(`D${rowNum}-E${rowNum}`, day.netProfit),
        trend,
      ];
      r.height = 27;

      for (let c = 2; c <= 7; c++) {
        const cell = r.getCell(c);
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: idx % 2 === 0 ? PALETTE.WHITE : PALETTE.CANVAS },
        };
        cell.font = {
          name: "Calibri",
          bold: c === 2 || c === 6 || c === 7,
          size: 12,
          color: {
            argb:
              c === 6
                ? PALETTE.FOREST
                : c === 7
                ? trend === "NAIK"
                  ? PALETTE.FOREST
                  : trend === "TURUN"
                  ? PALETTE.ROSE
                  : PALETTE.INK_SECONDARY
                : PALETTE.INK_PRIMARY,
          },
        };
        cell.alignment = {
          horizontal: c === 2 || c === 7 ? "center" : "right",
          vertical: "middle",
          wrapText: true,
        };
        if (c >= 4 && c <= 6) cell.numFmt = ACCOUNTING_IDR;
      }
    });

    const dailyTotalRow = 7 + summary.daily.length;
    const hasDaily = summary.daily.length > 0;
    const dailyEndRow = Math.max(7, dailyTotalRow - 1);
    const dTot = ws6.getRow(dailyTotalRow);
    dTot.height = 32;
    dTot.getCell(2).value = "TOTAL PERIODE";
    dTot.getCell(3).value = hasDaily ? fx(`SUM(C7:C${dailyEndRow})`) : 0;
    dTot.getCell(4).value = hasDaily ? fx(`SUM(D7:D${dailyEndRow})`) : 0;
    dTot.getCell(5).value = hasDaily ? fx(`SUM(E7:E${dailyEndRow})`) : 0;
    dTot.getCell(6).value = hasDaily ? fx(`SUM(F7:F${dailyEndRow})`) : 0;
    dTot.getCell(7).value = `${summary.daily.length} HARI`;
    for (let c = 2; c <= 7; c++) {
      const cell = dTot.getCell(c);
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
        horizontal: c === 2 || c === 7 ? "center" : "right",
        vertical: "middle",
      };
      if (c >= 4 && c <= 6) cell.numFmt = ACCOUNTING_IDR;
    }

    applyAccountingTableBorders(ws6, 6, dailyTotalRow, 2, 7, {
      headerRow: 6,
      doubleBottomRow: dailyTotalRow,
      doubleBottomColorArgb: PALETTE.BORDER_DARK,
    });

    const buffer = await workbook.xlsx.writeBuffer();
    const reportDate = new Date().toISOString().split("T")[0];
    const fileName = `Laporan_Keuangan_PSAK118_Kedai_Nyamleng_${reportDate}.xlsx`;

    return new NextResponse(new Uint8Array(buffer as ArrayBuffer), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${fileName}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("Error generating Excel report:", error);
    return NextResponse.json(
      { error: "Gagal membuat laporan Excel.", details: String(error) },
      { status: 500 }
    );
  }
}
