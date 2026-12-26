export interface ExportTransactionItem {
  nameSnapshot: string;
  priceSnapshot: number;
  hppSnapshot?: number | null;
  qty: number;
  category?: string | null;
}

export interface ExportTransaction {
  id: string;
  orderNumber?: string | null;
  customerName?: string | null;
  orderType?: string | null;
  tableNumber?: string | null;
  subtotal?: number | null;
  discountAmount?: number | null;
  tax?: number | null;
  total?: number | null;
  hppTotal?: number | null;
  netProfit?: number | null;
  cashReceived?: number | null;
  createdAt: string | Date;
  items?: ExportTransactionItem[];
}

export type RiskLevel = "LOW" | "MODERATE" | "HIGH";

export interface MetricEvaluation {
  label: string;
  risk: RiskLevel;
  riskTag: string;
  summary: string;
}

export interface ProductMetric {
  name: string;
  qty: number;
  grossRevenue: number;
  netRevenue: number;
  hpp: number;
  netProfit: number;
  marginRatio: number; // 0..1
  hppRatio: number; // 0..1
}

export interface DailyMetric {
  dateKey: string;
  dateLabel: string;
  txCount: number;
  grossRevenue: number;
  discount: number;
  netRevenue: number;
  hpp: number;
  tax: number;
  netProfit: number;
}

export interface Psak118FinancialSummary {
  txCount: number;
  dineInCount: number;
  takeawayCount: number;
  grossSales: number; // Penjualan Bruto (sebelum diskon)
  totalDiscount: number; // Potongan & Voucher Promo
  netRevenue: number; // Pendapatan Usaha Netto (PSAK 118 Operasi)
  totalHpp: number; // Beban Pokok Penjualan (HPP)
  grossProfit: number; // Laba Bruto / Laba Operasi
  operatingProfit: number; // Subtotal Wajib PSAK 118: Laba Operasi
  investingIncome: number; // Kategori Investasi (PSAK 118)
  profitBeforeFinancingAndTax: number; // Subtotal Wajib PSAK 118
  financingExpense: number; // Kategori Pendanaan (PSAK 118)
  totalTax: number; // Beban Pajak Penghasilan / PB1
  netProfit: number; // Laba Bersih Periode Berjalan
  totalCashCollected: number; // Total Kas Diterima (t.total)
  avgOrderValue: number; // MPM: AOV
  gpmPct: number; // MPM: Gross Profit Margin (%)
  hppPct: number; // MPM: Food Cost / HPP Ratio (%)
  discountPct: number; // MPM: Rasio Diskon (%)
  gpmEval: MetricEvaluation;
  hppEval: MetricEvaluation;
  aovEval: MetricEvaluation;
  discountEval: MetricEvaluation;
  products: ProductMetric[];
  anomalyProducts: ProductMetric[];
  daily: DailyMetric[];
  top3Names: string;
  strategicRecommendations: string[];
}

export function formatIdr(val: number): string {
  const abs = Math.abs(Math.round(val));
  const formatted = `Rp ${abs.toLocaleString("id-ID")}`;
  return val < 0 ? `(${formatted})` : formatted;
}

export function computePsak118Summary(
  transactions: ExportTransaction[]
): Psak118FinancialSummary {
  let grossSales = 0;
  let totalDiscount = 0;
  let totalTax = 0;
  let totalHpp = 0;
  let totalCashCollected = 0;
  let dineInCount = 0;
  let takeawayCount = 0;

  const productMap: Record<
    string,
    { qty: number; grossRevenue: number; netRevenue: number; hpp: number }
  > = {};
  const dailyMap: Record<string, DailyMetric> = {};

  const sorted = [...transactions].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  );

  for (const t of sorted) {
    const trxSubtotal = Number(t.subtotal || 0);
    const trxDiscount = Number(t.discountAmount || 0);
    const trxTax = Number(t.tax || 0);
    const trxTotal = Number(t.total || 0);
    const trxHpp = Number(t.hppTotal || 0);

    // Derive gross sales safely even if legacy subtotal is 0
    const derivedGross =
      trxSubtotal > 0 ? trxSubtotal : Math.max(0, trxTotal - trxTax + trxDiscount);
    const derivedNetRev = Math.max(0, derivedGross - trxDiscount);
    const derivedProfit = derivedNetRev - trxHpp;

    grossSales += derivedGross;
    totalDiscount += trxDiscount;
    totalTax += trxTax;
    totalHpp += trxHpp;
    totalCashCollected += trxTotal;

    if ((t.orderType || "").toLowerCase() === "dine-in") {
      dineInCount++;
    } else {
      takeawayCount++;
    }

    // Daily aggregation
    const dObj = new Date(t.createdAt);
    const dateKey = dObj.toISOString().slice(0, 10);
    const dateLabel = dObj.toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
    if (!dailyMap[dateKey]) {
      dailyMap[dateKey] = {
        dateKey,
        dateLabel,
        txCount: 0,
        grossRevenue: 0,
        discount: 0,
        netRevenue: 0,
        hpp: 0,
        tax: 0,
        netProfit: 0,
      };
    }
    dailyMap[dateKey].txCount += 1;
    dailyMap[dateKey].grossRevenue += derivedGross;
    dailyMap[dateKey].discount += trxDiscount;
    dailyMap[dateKey].netRevenue += derivedNetRev;
    dailyMap[dateKey].hpp += trxHpp;
    dailyMap[dateKey].tax += trxTax;
    dailyMap[dateKey].netProfit += derivedProfit;

    // Product aggregation with proportional discount allocation
    const items = t.items || [];
    const itemsGross = items.reduce(
      (sum, it) => sum + Number(it.priceSnapshot || 0) * it.qty,
      0
    );
    const netRatio =
      itemsGross > 0
        ? Math.max(0, (itemsGross - trxDiscount) / itemsGross)
        : 1;

    for (const item of items) {
      const name = item.nameSnapshot || "Produk";
      if (!productMap[name]) {
        productMap[name] = { qty: 0, grossRevenue: 0, netRevenue: 0, hpp: 0 };
      }
      const itemGross = Number(item.priceSnapshot || 0) * item.qty;
      const itemNet = Math.round(itemGross * netRatio);
      const itemHpp = Number(item.hppSnapshot || 0) * item.qty;

      productMap[name].qty += item.qty;
      productMap[name].grossRevenue += itemGross;
      productMap[name].netRevenue += itemNet;
      productMap[name].hpp += itemHpp;
    }
  }

  const txCount = sorted.length;
  const netRevenue = Math.max(0, grossSales - totalDiscount);
  const grossProfit = netRevenue - totalHpp;
  const operatingProfit = grossProfit; // Beban operasional lain di luar HPP dicatat terpisah bila ada
  const investingIncome = 0;
  const profitBeforeFinancingAndTax = operatingProfit + investingIncome;
  const financingExpense = 0;
  const netProfit = profitBeforeFinancingAndTax - financingExpense;

  const avgOrderValue = txCount > 0 ? Math.round(netRevenue / txCount) : 0;
  const gpmPct = netRevenue > 0 ? (grossProfit / netRevenue) * 100 : 0;
  const hppPct = netRevenue > 0 ? (totalHpp / netRevenue) * 100 : 0;
  const discountPct = grossSales > 0 ? (totalDiscount / grossSales) * 100 : 0;

  // Mathematically consistent F&B financial risk evaluations
  const gpmEval: MetricEvaluation =
    txCount === 0
      ? {
          label: "BELUM ADA DATA",
          risk: "MODERATE",
          riskTag: "NO DATA",
          summary: "Belum terdapat transaksi selesai pada periode pelaporan ini.",
        }
      : gpmPct >= 45
      ? {
          label: "SANGAT SEHAT",
          risk: "LOW",
          riskTag: "LOW RISK",
          summary: `Pendapatan Netto ${formatIdr(netRevenue)} menghasilkan Laba Operasi ${formatIdr(
            operatingProfit
          )} dengan Gross Profit Margin ${gpmPct.toFixed(
            1
          )}%. Profitabilitas sangat sehat di atas benchmark industri F&B (>= 45%).`,
        }
      : gpmPct >= 30
      ? {
          label: "SEHAT",
          risk: "LOW",
          riskTag: "LOW RISK",
          summary: `Pendapatan Netto ${formatIdr(netRevenue)} menghasilkan Laba Operasi ${formatIdr(
            operatingProfit
          )} dengan GPM ${gpmPct.toFixed(
            1
          )}%. Struktur margin berada pada zona sehat dan profitabel.`,
        }
      : gpmPct >= 15
      ? {
          label: "MODERAT",
          risk: "MODERATE",
          riskTag: "MODERATE RISK",
          summary: `Pendapatan Netto ${formatIdr(netRevenue)} menghasilkan Laba Operasi ${formatIdr(
            operatingProfit
          )} dengan GPM ${gpmPct.toFixed(
            1
          )}%. Margin berada di zona moderat (< 30%); disarankan optimasi komposisi menu bermargin tinggi atau penyesuaian harga jual.`,
        }
      : {
          label: "KRITIS",
          risk: "HIGH",
          riskTag: "HIGH RISK",
          summary: `GPM tercatat ${gpmPct.toFixed(
            1
          )}% dengan Laba Operasi ${formatIdr(
            operatingProfit
          )}. Margin di bawah batas aman 15%; diperlukan evaluasi segera atas HPP bahan baku dan strategi penetapan harga.`,
        };

  const hppEval: MetricEvaluation =
    txCount === 0
      ? {
          label: "BELUM ADA DATA",
          risk: "MODERATE",
          riskTag: "NO DATA",
          summary: "Belum terdapat data beban pokok penjualan pada periode ini.",
        }
      : hppPct <= 35
      ? {
          label: "SANGAT EFISIEN",
          risk: "LOW",
          riskTag: "OPTIMAL",
          summary: `Total Beban Pokok Penjualan (HPP) sebesar ${formatIdr(
            totalHpp
          )} (${hppPct.toFixed(
            1
          )}% dari Pendapatan Netto). Efisiensi food cost sangat optimal (<= 35%).`,
        }
      : hppPct <= 45
      ? {
          label: "EFISIEN",
          risk: "LOW",
          riskTag: "IDEAL",
          summary: `Total HPP sebesar ${formatIdr(totalHpp)} (${hppPct.toFixed(
            1
          )}% dari Pendapatan Netto). Pengendalian biaya bahan baku terjaga dalam batas ideal F&B (<= 45%).`,
        }
      : hppPct <= 55
      ? {
          label: "PERLU KONTROL",
          risk: "MODERATE",
          riskTag: "WATCHLIST",
          summary: `Total HPP sebesar ${formatIdr(totalHpp)} (${hppPct.toFixed(
            1
          )}% dari Pendapatan Netto), sedikit melampaui target ideal 45%. Disarankan audit porsi resep dan perbandingan harga supplier.`,
        }
      : {
          label: "TINGGI",
          risk: "HIGH",
          riskTag: "HIGH COST",
          summary: `Total HPP mencapai ${formatIdr(totalHpp)} (${hppPct.toFixed(
            1
          )}% dari Pendapatan Netto), jauh di atas ambang ideal F&B (<= 45%). Wajib dilakukan evaluasi ulang kalkulasi HPP per menu, pengendalian waste dapur, dan revisi harga jual.`,
        };

  const aovEval: MetricEvaluation =
    txCount === 0
      ? {
          label: "BELUM ADA DATA",
          risk: "MODERATE",
          riskTag: "NO DATA",
          summary: "Belum ada transaksi untuk menghitung nilai rata-rata keranjang.",
        }
      : avgOrderValue >= 35000
      ? {
          label: "HIGH VALUE",
          risk: "LOW",
          riskTag: "HIGH VALUE",
          summary: `Rata-rata nilai pesanan (AOV) mencapai ${formatIdr(
            avgOrderValue
          )} dari ${txCount} transaksi (${dineInCount} Dine-In, ${takeawayCount} Takeaway). Daya beli pelanggan sangat kuat.`,
        }
      : avgOrderValue >= 20000
      ? {
          label: "NORMAL",
          risk: "LOW",
          riskTag: "STABIL",
          summary: `Rata-rata nilai pesanan (AOV) sebesar ${formatIdr(
            avgOrderValue
          )} dari ${txCount} transaksi. Terdapat ruang peningkatan AOV melalui paket bundling minuman & add-on.`,
        }
      : {
          label: "POTENSI UPSELL",
          risk: "MODERATE",
          riskTag: "OPTIMASI",
          summary: `AOV tercatat ${formatIdr(
            avgOrderValue
          )} per transaksi. Disarankan menerapkan promo minimum belanja (voucher) dan paket bundling hemat.`,
        };

  const discountEval: MetricEvaluation =
    discountPct <= 5
      ? {
          label: "TERKENDALI",
          risk: "LOW",
          riskTag: "AMAN",
          summary: `Total diskon ${formatIdr(
            totalDiscount
          )} (${discountPct.toFixed(1)}% dari penjualan bruto) sangat terkendali.`,
        }
      : discountPct <= 10
      ? {
          label: "WAJAR",
          risk: "LOW",
          riskTag: "WAJAR",
          summary: `Total diskon ${formatIdr(
            totalDiscount
          )} (${discountPct.toFixed(1)}% dari penjualan bruto) berada dalam batas wajar <= 10%.`,
        }
      : {
          label: "TINGGI",
          risk: "MODERATE",
          riskTag: "REVIEW PROMO",
          summary: `Rasio diskon mencapai ${discountPct.toFixed(
            1
          )}% (> 10%). Tinjau batas maksimal potongan voucher agar tidak menggerus margin operasi.`,
        };

  const products: ProductMetric[] = Object.entries(productMap)
    .map(([name, p]) => {
      const profit = p.netRevenue - p.hpp;
      return {
        name,
        qty: p.qty,
        grossRevenue: p.grossRevenue,
        netRevenue: p.netRevenue,
        hpp: p.hpp,
        netProfit: profit,
        marginRatio: p.netRevenue > 0 ? profit / p.netRevenue : 0,
        hppRatio: p.netRevenue > 0 ? p.hpp / p.netRevenue : 0,
      };
    })
    .sort((a, b) => b.netRevenue - a.netRevenue);

  const anomalyProducts = products.filter((p) => p.hppRatio > 0.55);
  const top3Names = products
    .slice(0, 3)
    .map((p) => p.name)
    .join(", ");

  const strategicRecommendations: string[] = [];
  if (hppPct > 45) {
    strategicRecommendations.push(
      `1. Prioritas Pengendalian HPP: Rasio HPP saat ini ${hppPct.toFixed(
        1
      )}% (target <= 45%). Periksa ulang input HPP/resep pada ${
        anomalyProducts.length > 0
          ? `${anomalyProducts.length} menu ber-HPP tinggi (${anomalyProducts
              .slice(0, 2)
              .map((a) => a.name)
              .join(", ")})`
          : "menu utama"
      } dan evaluasi harga supplier.`
    );
  } else {
    strategicRecommendations.push(
      `1. Pertahankan Efisiensi Food Cost: Rasio HPP ${hppPct.toFixed(
        1
      )}% terjaga sehat; kunci harga supplier utama untuk menjaga stabilitas margin.`
    );
  }

  strategicRecommendations.push(
    `2. Optimasi AOV & Bundling: Manfaatkan produk terlaris (${
      top3Names || "Menu Unggulan"
    }) sebagai paket bundling minuman/topping untuk mendorong AOV di atas ${formatIdr(
      Math.max(40000, Math.round((avgOrderValue * 1.15) / 1000) * 1000)
    )}.`
  );

  strategicRecommendations.push(
    `3. Kesiapan Pelaporan PSAK 118 (2027) & SAK EMKM: Pencatatan terpisah atas Pendapatan Netto, HPP, dan Diskon telah mendukung penyajian Laba Operasi dan pengungkapan MPM secara auditable.`
  );

  const daily = Object.values(dailyMap).sort((a, b) =>
    a.dateKey.localeCompare(b.dateKey)
  );

  return {
    txCount,
    dineInCount,
    takeawayCount,
    grossSales,
    totalDiscount,
    netRevenue,
    totalHpp,
    grossProfit,
    operatingProfit,
    investingIncome,
    profitBeforeFinancingAndTax,
    financingExpense,
    totalTax,
    netProfit,
    totalCashCollected,
    avgOrderValue,
    gpmPct,
    hppPct,
    discountPct,
    gpmEval,
    hppEval,
    aovEval,
    discountEval,
    products,
    anomalyProducts,
    daily,
    top3Names,
    strategicRecommendations,
  };
}
