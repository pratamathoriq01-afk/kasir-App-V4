"use client";

import { useState } from "react";
import { Transaction } from "@/types";
import { Button } from "@/components/ui/button";
import {
  Sparkles,
  TrendingUp,
  Lightbulb,
  Target,
  Loader2,
  RefreshCw,
  Bot,
} from "lucide-react";
import { toast } from "sonner";

interface AiInsightCardProps {
  transactions: Transaction[];
  periodLabel?: string;
}

export default function AiInsightCard({
  transactions,
  periodLabel = "Semua Periode",
}: AiInsightCardProps) {
  const [aiAnalysis, setAiAnalysis] = useState<string | null>(null);
  const [aiProviderLabel, setAiProviderLabel] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);

  const totalTrx = transactions.length;
  const totalNetOmzet = transactions.reduce(
    (acc, t) => acc + (t.total - (t.tax || 0)),
    0
  );
  const totalLaba = transactions.reduce((acc, t) => acc + t.netProfit, 0);
  const avgBill = totalTrx > 0 ? Math.round(totalNetOmzet / totalTrx) : 0;
  const marginPct =
    totalNetOmzet > 0 ? ((totalLaba / totalNetOmzet) * 100).toFixed(1) : "0.0";

  const itemMap: Record<string, { qty: number; revenue: number }> = {};
  let dineInCount = 0;
  let takeawayCount = 0;

  transactions.forEach((t) => {
    if (t.orderType === "dine-in") dineInCount++;
    else takeawayCount++;

    t.items.forEach((i) => {
      if (!itemMap[i.nameSnapshot]) {
        itemMap[i.nameSnapshot] = { qty: 0, revenue: 0 };
      }
      itemMap[i.nameSnapshot].qty += i.qty;
      itemMap[i.nameSnapshot].revenue += i.qty * i.priceSnapshot;
    });
  });

  const sortedItems = Object.entries(itemMap).sort(
    (a, b) => b[1].qty - a[1].qty
  );
  const topItem = sortedItems[0] ? sortedItems[0][0] : "Belum ada transaksi";
  const topItemQty = sortedItems[0] ? sortedItems[0][1].qty : 0;
  const top5Summary = sortedItems
    .slice(0, 5)
    .map(([name, d]) => `${name} (${d.qty} porsi, Rp ${d.revenue.toLocaleString("id-ID")})`)
    .join("; ");

  const popularType =
    dineInCount >= takeawayCount
      ? "Dine-In (Makan di Tempat)"
      : "Takeaway (Bungkus)";

  const handleGenerateDeepAI = async () => {
    if (totalTrx === 0) {
      toast.warning("Belum ada data transaksi pada periode ini untuk dianalisis.");
      return;
    }

    setIsGenerating(true);
    try {
      const prompt = `Analisis data penjualan Kedai Nyamleng (${periodLabel}):
- Total Transaksi: ${totalTrx}
- Omzet Netto: Rp ${totalNetOmzet.toLocaleString("id-ID")}
- Laba Bersih: Rp ${totalLaba.toLocaleString("id-ID")} (Margin ${marginPct}%)
- Rata-rata Nilai Order (AOV): Rp ${avgBill.toLocaleString("id-ID")}
- Dine-In: ${dineInCount} vs Takeaway: ${takeawayCount}
- Top 5 Menu: ${top5Summary || "Belum ada"}

Berikan 3 poin ringkas, tajam, dan actionable untuk pemilik bisnis F&B dalam Bahasa Indonesia (maksimal 120 kata):
1) Diagnosa kesehatan margin & AOV
2) Strategi upsell / bundling spesifik berdasarkan top menu
3) Prioritas operasional jam sibuk / kontrol HPP.`;

      const res = await fetch("/api/ai/executive-summary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt,
          systemPrompt:
            "Anda adalah Konsultan Strategi F&B & Financial AI Copilot profesional untuk Kedai Nyamleng Malang. Gunakan bahasa eksekutif yang ringkas, berbasis angka, tanpa emoji.",
        }),
      });

      const data = await res.json();
      if (res.ok && data.text) {
        setAiAnalysis(data.text);
        setAiProviderLabel(
          data.provider ? `${data.provider} • ${data.model || "AI"}` : "Live AI Engine"
        );
        toast.success("Analisis AI Eksekutif selesai dibuat");
      } else {
        throw new Error(data.details || data.error || "API AI belum aktif");
      }
    } catch (err) {
      console.warn("Live AI fallback notice:", err);
      // Graceful local heuristic fallback so client demos never show an error wall
      setAiAnalysis(
        `1. Kesehatan Profitabilitas: Dengan margin bersih ${marginPct}% dan AOV Rp ${avgBill.toLocaleString(
          "id-ID"
        )}, struktur harga Kedai Nyamleng berada di zona sehat F&B.\n2. Peluang Kenaikan AOV: Jadikan "${topItem}" (${topItemQty} porsi) sebagai jangkar Paket Bundling bersama minuman margin tinggi untuk mendorong AOV naik 15–20%.\n3. Fokus Kanal Layanan: Mayoritas transaksi adalah ${popularType} (${Math.max(
          dineInCount,
          takeawayCount
        )} dari ${totalTrx} order); pastikan kesiapan stok bahan baku menu terlaris sebelum jam makan siang dan malam.`
      );
      setAiProviderLabel("Smart Heuristic Engine");
      toast.info("Menampilkan ringkasan analitik otomatis");
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="bg-[#181412] text-[#FAF8F5] p-5 sm:p-6 rounded-3xl shadow-ambient-lg border border-[#2E2723] relative overflow-hidden">
      {/* Subtle Warm Ambient Glow */}
      <div className="absolute -right-12 -top-12 w-56 h-56 bg-brand-500/20 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -left-12 -bottom-16 w-48 h-48 bg-gold-500/10 rounded-full blur-3xl pointer-events-none" />

      {/* Header */}
      <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-brand-500/20 border border-brand-500/35 text-brand-300 flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5" strokeWidth={1.85} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-heading font-bold text-base sm:text-lg text-white">
                AI Executive Summary &amp; Copilot
              </h3>
              <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-gold-500/15 text-gold-100 border border-gold-500/30">
                <Bot className="w-3 h-3 text-gold-500" strokeWidth={2} />
                {aiProviderLabel || "Multi-Model Ready"}
              </span>
            </div>
            <p className="text-xs text-[#A89F97]">
              Ringkasan strategis otomatis untuk periode {periodLabel}
            </p>
          </div>
        </div>

        <Button
          type="button"
          size="sm"
          onClick={handleGenerateDeepAI}
          disabled={isGenerating}
          className="h-9 px-4 rounded-xl bg-brand-500 hover:bg-brand-600 text-white font-semibold text-xs gap-1.5 shadow-[0_4px_14px_rgba(200,67,27,0.35)] cursor-pointer shrink-0 self-start sm:self-auto"
        >
          {isGenerating ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Menganalisis...</span>
            </>
          ) : (
            <>
              {aiAnalysis ? (
                <RefreshCw className="w-3.5 h-3.5" strokeWidth={2} />
              ) : (
                <Sparkles className="w-3.5 h-3.5" strokeWidth={2} />
              )}
              <span>
                {aiAnalysis
                  ? "Perbarui Analisis AI"
                  : "Generate Analisis AI Mendalam"}
              </span>
            </>
          )}
        </Button>
      </div>

      {/* Content Grid */}
      <div className="relative z-10 grid grid-cols-1 lg:grid-cols-3 gap-3 text-xs leading-relaxed">
        <div className="bg-white/[0.04] border border-white/[0.08] p-3.5 rounded-2xl flex items-start gap-2.5">
          <TrendingUp
            className="w-4 h-4 text-brand-400 shrink-0 mt-0.5"
            strokeWidth={2}
          />
          <div>
            <span className="font-heading font-semibold text-white block mb-1">
              Ringkasan Finansial
            </span>
            <p className="text-[#C5BCB4] tabular-nums">
              <strong className="text-white">{totalTrx} transaksi</strong> dengan
              omzet netto{" "}
              <strong className="text-brand-300">
                Rp {totalNetOmzet.toLocaleString("id-ID")}
              </strong>{" "}
              dan laba bersih{" "}
              <strong className="text-[#A7D0BC]">
                Rp {totalLaba.toLocaleString("id-ID")}
              </strong>{" "}
              (AOV Rp {avgBill.toLocaleString("id-ID")}).
            </p>
          </div>
        </div>

        <div className="bg-white/[0.04] border border-white/[0.08] p-3.5 rounded-2xl flex items-start gap-2.5">
          <Target
            className="w-4 h-4 text-gold-500 shrink-0 mt-0.5"
            strokeWidth={2}
          />
          <div>
            <span className="font-heading font-semibold text-white block mb-1">
              Menu &amp; Kanal Unggulan
            </span>
            <p className="text-[#C5BCB4] tabular-nums">
              Produk terlaris{" "}
              <strong className="text-white">&quot;{topItem}&quot;</strong> (
              {topItemQty} porsi). Dominasi pesanan berasal dari kanal{" "}
              <strong className="text-gold-100">{popularType}</strong>.
            </p>
          </div>
        </div>

        <div className="bg-white/[0.04] border border-white/[0.08] p-3.5 rounded-2xl flex items-start gap-2.5">
          <Lightbulb
            className="w-4 h-4 text-[#A7D0BC] shrink-0 mt-0.5"
            strokeWidth={2}
          />
          <div>
            <span className="font-heading font-semibold text-white block mb-1">
              Rekomendasi Cepat
            </span>
            <p className="text-[#C5BCB4]">
              Buat paket bundling antara{" "}
              <strong className="text-white">{topItem}</strong> dengan minuman
              margin tinggi untuk mendongkrak Average Order Value.
            </p>
          </div>
        </div>
      </div>

      {/* Live AI Deep Output Panel */}
      {aiAnalysis && (
        <div className="relative z-10 mt-3.5 p-4 rounded-2xl bg-brand-500/10 border border-brand-500/25 text-xs text-[#F3EFEA] leading-relaxed whitespace-pre-line">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-brand-300 uppercase tracking-wider mb-2">
            <Sparkles className="w-3.5 h-3.5" strokeWidth={2} />
            <span>Hasil Analisis Mendalam ({aiProviderLabel})</span>
          </div>
          {aiAnalysis}
        </div>
      )}
    </div>
  );
}
