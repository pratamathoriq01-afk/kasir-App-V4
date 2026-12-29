"use client";

import { useState, useEffect } from "react";
import { Voucher } from "@/types";
import { broadcastPOSSync } from "@/lib/data-service";
import { isDemoMode, getDemoVouchers, saveDemoVouchers } from "@/lib/demo-mode";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Ticket,
  Plus,
  Trash2,
  Edit3,
  CheckCircle2,
  XCircle,
  Sparkles,
  Info,
  Percent,
  Banknote,
  X,
} from "lucide-react";
import { toast } from "sonner";

interface VoucherManagementModalProps {
  isOpen: boolean;
  onClose: () => void;
}

function formatThousandInput(val: string | number): string {
  if (val === "" || val === null || val === undefined) return "";
  const rawNum = String(val).replace(/\D/g, "");
  if (!rawNum) return "";
  return new Intl.NumberFormat("id-ID").format(parseInt(rawNum, 10));
}

function parseThousandInput(val: string | number): number {
  if (!val) return 0;
  const clean = String(val).replace(/\D/g, "");
  return clean ? parseInt(clean, 10) : 0;
}

export default function VoucherManagementModal({
  isOpen,
  onClose,
}: VoucherManagementModalProps) {
  const [vouchers, setVouchers] = useState<Voucher[]>([]);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingVoucher, setEditingVoucher] = useState<Voucher | null>(null);

  const [code, setCode] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [discountType, setDiscountType] = useState<"percent" | "fixed">(
    "percent"
  );
  const [discountValueStr, setDiscountValueStr] = useState<string>("10");
  const [maxDiscountStr, setMaxDiscountStr] = useState<string>("");
  const [minSubtotalStr, setMinSubtotalStr] = useState<string>("25.000");
  const [validUntil, setValidUntil] = useState("2026-12-31");
  const [isActive, setIsActive] = useState<boolean>(true);

  const loadVouchers = async () => {
    if (isDemoMode()) {
      setVouchers(getDemoVouchers());
      return;
    }
    try {
      const res = await fetch(`/api/vouchers?t=${Date.now()}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        setVouchers(data);
      }
    } catch (err) {
      console.error("Gagal memuat voucher:", err);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    const id = requestAnimationFrame(() => {
      void loadVouchers();
    });
    return () => cancelAnimationFrame(id);
  }, [isOpen]);

  const handleOpenCreateForm = () => {
    setEditingVoucher(null);
    setCode("");
    setTitle("");
    setDescription("");
    setDiscountType("percent");
    setDiscountValueStr("10");
    setMaxDiscountStr("");
    setMinSubtotalStr("25.000");
    setValidUntil("2026-12-31");
    setIsActive(true);
    setIsFormOpen(true);
  };

  const handleOpenEditForm = (v: Voucher) => {
    setEditingVoucher(v);
    setCode(v.code);
    setTitle(v.title);
    setDescription(v.description || "");
    const isFixed = v.discountType === "fixed";
    setDiscountType(isFixed ? "fixed" : "percent");
    setDiscountValueStr(
      isFixed
        ? formatThousandInput(v.discountValue)
        : String(v.discountValue || 0)
    );
    setMaxDiscountStr(v.maxDiscount ? formatThousandInput(v.maxDiscount) : "");
    setMinSubtotalStr(formatThousandInput(v.minSubtotal || 0));
    setValidUntil(v.validUntil || "2026-12-31");
    setIsActive(v.isActive ?? true);
    setIsFormOpen(true);
  };

  const handleSaveVoucher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code || !title) return;

    const isEdit = Boolean(editingVoucher);
    const numDiscount =
      discountType === "fixed"
        ? parseThousandInput(discountValueStr)
        : parseFloat(discountValueStr) || 0;
    const numMaxDiscount = maxDiscountStr
      ? parseThousandInput(maxDiscountStr)
      : null;
    const numMinSubtotal = parseThousandInput(minSubtotalStr);
    const voucherId = editingVoucher?.id || `vcr-${Date.now()}`;
    const cleanCode = code.trim().toUpperCase();

    const optimisticVoucher: Voucher = {
      id: voucherId,
      code: cleanCode,
      title: title.trim(),
      description: description.trim(),
      discountType,
      discountValue: numDiscount,
      maxDiscount: numMaxDiscount,
      minSubtotal: numMinSubtotal,
      validUntil,
      isActive,
    };

    const updatedList = isEdit
      ? vouchers.map((v) => (v.id === voucherId ? optimisticVoucher : v))
      : [optimisticVoucher, ...vouchers];

    setVouchers(updatedList);
    setIsFormOpen(false);
    setEditingVoucher(null);
    broadcastPOSSync("VOUCHER_UPDATED", optimisticVoucher);
    toast.success(`Voucher ${cleanCode} tersimpan`);

    if (isDemoMode()) {
      saveDemoVouchers(updatedList);
      return;
    }

    try {
      await fetch("/api/vouchers", {
        method: isEdit ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(optimisticVoucher),
      });
      loadVouchers();
    } catch (err) {
      console.error("Error save voucher in background:", err);
    }
  };

  const handleToggleStatus = async (voucher: Voucher) => {
    const toggled = { ...voucher, isActive: !voucher.isActive };
    setVouchers((prev) => {
      const next = prev.map((v) => (v.id === voucher.id ? toggled : v));
      if (isDemoMode()) saveDemoVouchers(next);
      return next;
    });
    broadcastPOSSync("VOUCHER_UPDATED", toggled);
    toast.info(
      toggled.isActive
        ? `Voucher ${voucher.code} diaktifkan`
        : `Voucher ${voucher.code} dinonaktifkan`
    );

    if (isDemoMode()) return;

    try {
      await fetch("/api/vouchers", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: voucher.id,
          isActive: toggled.isActive,
        }),
      });
      loadVouchers();
    } catch (err) {
      console.error("Error toggle status voucher:", err);
    }
  };

  const handleDelete = (voucher: Voucher) => {
    toast(`Hapus voucher "${voucher.code}"?`, {
      action: {
        label: "Hapus",
        onClick: async () => {
          setVouchers((prev) => {
            const next = prev.filter((v) => v.id !== voucher.id);
            if (isDemoMode()) saveDemoVouchers(next);
            return next;
          });
          broadcastPOSSync("VOUCHER_UPDATED", { ...voucher, isActive: false });
          toast.success(`Voucher ${voucher.code} dihapus`);
          if (isDemoMode()) return;
          try {
            await fetch(`/api/vouchers?id=${voucher.id}`, { method: "DELETE" });
            loadVouchers();
          } catch (err) {
            console.error("Error delete voucher:", err);
          }
        },
      },
    });
  };

  if (!isOpen) return null;

  const sampleSubtotal = 100000;
  const numVal =
    discountType === "fixed"
      ? parseThousandInput(discountValueStr)
      : parseFloat(discountValueStr) || 0;
  const numMax = maxDiscountStr ? parseThousandInput(maxDiscountStr) : null;
  let sampleDiscount = 0;
  if (discountType === "percent") {
    sampleDiscount = Math.round((sampleSubtotal * numVal) / 100);
    if (numMax && numMax > 0) {
      sampleDiscount = Math.min(sampleDiscount, numMax);
    }
  } else {
    sampleDiscount = Math.min(numVal, sampleSubtotal);
  }

  const percentPresets = [5, 10, 15, 20, 25, 30, 50];
  const fixedPresets = [2000, 5000, 10000, 15000, 20000, 50000];
  const maxCapPresets = [
    { label: "Tanpa Batas", val: "" },
    { label: "Maks 10rb", val: "10.000" },
    { label: "Maks 15rb", val: "15.000" },
    { label: "Maks 25rb", val: "25.000" },
    { label: "Maks 50rb", val: "50.000" },
  ];

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="w-[96vw] sm:w-[94vw] md:max-w-4xl lg:max-w-5xl p-0 overflow-hidden rounded-3xl border border-border-warm shadow-ambient-lg bg-surface-card flex flex-col max-h-[90vh]"
      >
        {/* Header */}
        <div className="bg-[#181412] px-5 py-4 text-white flex items-center justify-between shrink-0 border-b border-[#2A2420]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-brand-500 text-white rounded-xl flex items-center justify-center shrink-0">
              <Ticket className="w-5 h-5" strokeWidth={1.85} />
            </div>
            <div>
              <DialogTitle className="font-heading text-base font-bold text-white">
                Manajemen Voucher Promo
              </DialogTitle>
              <p className="text-xs text-[#B6ADA5]">
                Kode promo tersinkronisasi realtime ke Kasir POS &amp; Menu Digital
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" strokeWidth={2} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5 bg-surface-canvas/40">
          {/* Action Bar */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-surface-card p-3.5 rounded-2xl border border-border-warm">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-forest-600" />
              <span className="font-semibold text-xs text-ink-primary tabular-nums">
                {vouchers.length} Voucher Promo Terdaftar
              </span>
            </div>

            <Button
              size="sm"
              onClick={() => {
                if (isFormOpen) {
                  setIsFormOpen(false);
                  setEditingVoucher(null);
                } else {
                  handleOpenCreateForm();
                }
              }}
              className="bg-brand-500 hover:bg-brand-600 text-white font-semibold text-xs h-9 px-4 rounded-xl gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" strokeWidth={2.2} />
              <span>{isFormOpen ? "Tutup Form" : "Buat Voucher Baru"}</span>
            </Button>
          </div>

          {isFormOpen && (
            <form
              onSubmit={handleSaveVoucher}
              className="bg-surface-card p-5 rounded-2xl border border-brand-300 shadow-ambient space-y-4"
            >
              <div className="flex items-center justify-between border-b border-border-warm pb-3">
                <span className="font-heading text-sm font-bold text-ink-primary flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-brand-500" strokeWidth={1.85} />
                  {editingVoucher
                    ? `Edit Voucher: ${editingVoucher.code}`
                    : "Buat Voucher Promo Baru"}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="space-y-1.5">
                  <label className="font-semibold text-ink-primary block">
                    Kode Voucher <span className="text-rose-600">*</span>
                  </label>
                  <Input
                    type="text"
                    required
                    placeholder="Contoh: NYAMLENG20"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    className="uppercase font-mono font-bold h-10 text-sm rounded-xl bg-surface-canvas border-border-warm"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="font-semibold text-ink-primary block">
                    Judul Promo <span className="text-rose-600">*</span>
                  </label>
                  <Input
                    type="text"
                    required
                    placeholder="Contoh: Diskon Akhir Pekan 20%"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="font-semibold h-10 text-sm rounded-xl bg-surface-canvas border-border-warm"
                  />
                </div>

                <div className="space-y-1.5 md:col-span-2">
                  <label className="font-semibold text-ink-primary block">
                    Deskripsi Ringkas
                  </label>
                  <Input
                    type="text"
                    placeholder="Syarat & ketentuan singkat promo..."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="h-10 text-xs rounded-xl bg-surface-canvas border-border-warm"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="font-semibold text-ink-primary block">
                    Skema Diskon
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setDiscountType("percent");
                        setDiscountValueStr("20");
                      }}
                      className={`h-10 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 border cursor-pointer ${
                        discountType === "percent"
                          ? "bg-[#181412] text-white border-[#181412] dark:bg-brand-500 dark:border-brand-500"
                          : "bg-surface-canvas border-border-warm text-ink-secondary"
                      }`}
                    >
                      <Percent className="w-3.5 h-3.5" strokeWidth={2} />
                      <span>Persen (%)</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setDiscountType("fixed");
                        setDiscountValueStr("10.000");
                      }}
                      className={`h-10 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 border cursor-pointer ${
                        discountType === "fixed"
                          ? "bg-[#181412] text-white border-[#181412] dark:bg-brand-500 dark:border-brand-500"
                          : "bg-surface-canvas border-border-warm text-ink-secondary"
                      }`}
                    >
                      <Banknote className="w-3.5 h-3.5" strokeWidth={2} />
                      <span>Nominal (Rp)</span>
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="font-semibold text-ink-primary block">
                    {discountType === "percent"
                      ? "Persentase Diskon (%)"
                      : "Nominal Potongan (Rp)"}
                  </label>
                  <div className="relative flex items-center">
                    {discountType === "fixed" && (
                      <span className="absolute left-3.5 font-semibold text-ink-muted text-xs">
                        Rp
                      </span>
                    )}
                    <Input
                      type="text"
                      inputMode="numeric"
                      required
                      value={discountValueStr}
                      onChange={(e) => {
                        const raw = e.target.value;
                        if (discountType === "fixed") {
                          setDiscountValueStr(formatThousandInput(raw));
                        } else {
                          setDiscountValueStr(raw.replace(/[^\d.]/g, ""));
                        }
                      }}
                      className={`h-10 rounded-xl font-bold tabular-nums text-sm bg-surface-canvas border-border-warm ${
                        discountType === "fixed" ? "pl-10 pr-3" : "pl-3 pr-8"
                      }`}
                    />
                    {discountType === "percent" && (
                      <span className="absolute right-3 font-bold text-brand-600 text-xs">
                        %
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1 flex-wrap pt-1">
                    {discountType === "percent"
                      ? percentPresets.map((p) => (
                          <button
                            key={p}
                            type="button"
                            onClick={() => setDiscountValueStr(String(p))}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer tabular-nums ${
                              discountValueStr === String(p)
                                ? "bg-brand-500 text-white"
                                : "bg-surface-muted text-ink-secondary hover:text-ink-primary"
                            }`}
                          >
                            {p}%
                          </button>
                        ))
                      : fixedPresets.map((p) => {
                          const f = formatThousandInput(p);
                          return (
                            <button
                              key={p}
                              type="button"
                              onClick={() => setDiscountValueStr(f)}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer tabular-nums ${
                                discountValueStr === f
                                  ? "bg-brand-500 text-white"
                                  : "bg-surface-muted text-ink-secondary hover:text-ink-primary"
                              }`}
                            >
                              {f}
                            </button>
                          );
                        })}
                  </div>
                </div>

                {discountType === "percent" && (
                  <div className="md:col-span-2 p-3.5 bg-surface-canvas rounded-2xl border border-border-warm space-y-2">
                    <label className="font-semibold text-ink-primary block">
                      Batas Maksimal Potongan (Opsional)
                    </label>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <div className="relative flex-1">
                        <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-ink-muted">
                          Rp
                        </span>
                        <Input
                          type="text"
                          inputMode="numeric"
                          placeholder="Kosongkan jika tanpa batas"
                          value={maxDiscountStr}
                          onChange={(e) =>
                            setMaxDiscountStr(
                              formatThousandInput(e.target.value)
                            )
                          }
                          className="pl-10 h-9.5 rounded-xl font-semibold tabular-nums text-xs bg-surface-card border-border-warm"
                        />
                      </div>
                      <div className="flex items-center gap-1 flex-wrap">
                        {maxCapPresets.map((cap) => (
                          <button
                            key={cap.label}
                            type="button"
                            onClick={() => setMaxDiscountStr(cap.val)}
                            className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold cursor-pointer ${
                              maxDiscountStr === cap.val
                                ? "bg-[#181412] text-white dark:bg-brand-500"
                                : "bg-surface-muted text-ink-secondary"
                            }`}
                          >
                            {cap.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                <div className="space-y-1.5">
                  <label className="font-semibold text-ink-primary block">
                    Minimal Belanja (Rp)
                  </label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-ink-muted">
                      Rp
                    </span>
                    <Input
                      type="text"
                      inputMode="numeric"
                      value={minSubtotalStr}
                      onChange={(e) =>
                        setMinSubtotalStr(formatThousandInput(e.target.value))
                      }
                      className="pl-10 h-10 rounded-xl font-semibold tabular-nums text-sm bg-surface-canvas border-border-warm"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="font-semibold text-ink-primary block">
                    Berlaku Sampai
                  </label>
                  <Input
                    type="date"
                    value={validUntil}
                    onChange={(e) => setValidUntil(e.target.value)}
                    className="h-10 text-xs font-semibold rounded-xl bg-surface-canvas border-border-warm"
                  />
                </div>

                <div className="md:col-span-2 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setIsActive(true)}
                    className={`h-10 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 border cursor-pointer ${
                      isActive
                        ? "bg-forest-600 text-white border-forest-600"
                        : "bg-surface-canvas border-border-warm text-ink-secondary"
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4" strokeWidth={2} />
                    <span>Voucher Aktif</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsActive(false)}
                    className={`h-10 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 border cursor-pointer ${
                      !isActive
                        ? "bg-rose-600 text-white border-rose-600"
                        : "bg-surface-canvas border-border-warm text-ink-secondary"
                    }`}
                  >
                    <XCircle className="w-4 h-4" strokeWidth={2} />
                    <span>Nonaktifkan</span>
                  </button>
                </div>
              </div>

              <div className="p-3.5 bg-gold-50 dark:bg-gold-600/10 border border-gold-200 dark:border-gold-500/30 rounded-xl text-xs text-ink-primary flex items-center gap-2.5 tabular-nums">
                <Info
                  className="w-4 h-4 text-gold-600 shrink-0"
                  strokeWidth={2}
                />
                <span>
                  Simulasi belanja Rp 100.000 → Potongan{" "}
                  <strong className="text-forest-600 dark:text-forest-200">
                    Rp {sampleDiscount.toLocaleString("id-ID")}
                  </strong>
                </span>
              </div>

              <div className="pt-3 border-t border-border-warm flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setIsFormOpen(false);
                    setEditingVoucher(null);
                  }}
                  className="rounded-xl h-10 px-5 text-xs font-semibold border-border-warm cursor-pointer"
                >
                  Batal
                </Button>
                <Button
                  type="submit"
                  className="bg-brand-500 hover:bg-brand-600 text-white font-bold rounded-xl h-10 px-6 text-xs cursor-pointer"
                >
                  {editingVoucher ? "Update Voucher" : "Simpan Voucher"}
                </Button>
              </div>
            </form>
          )}

          {vouchers.length === 0 ? (
            <div className="text-center py-12 bg-surface-card border border-dashed border-border-warm rounded-2xl p-6">
              <Ticket
                className="w-8 h-8 mx-auto mb-2 text-ink-muted/60"
                strokeWidth={1.6}
              />
              <p className="font-heading font-bold text-ink-primary text-sm">
                Belum Ada Voucher Promo
              </p>
              <p className="text-xs text-ink-muted mt-1">
                Klik &quot;Buat Voucher Baru&quot; untuk menambahkan promo pertama.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {vouchers.map((v) => (
                <div
                  key={v.id}
                  className={`p-4 rounded-2xl border transition-all flex flex-col justify-between ${
                    v.isActive
                      ? "bg-surface-card border-border-warm shadow-soft-card hover:border-brand-300"
                      : "bg-surface-muted/40 border-border-warm/60 opacity-65"
                  }`}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-bold text-xs px-2.5 py-1 rounded-lg bg-brand-50 text-brand-600 border border-brand-200/70 dark:bg-brand-500/15 dark:text-brand-300">
                        {v.code}
                      </span>

                      <button
                        onClick={() => handleToggleStatus(v)}
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold border cursor-pointer ${
                          v.isActive
                            ? "bg-forest-50 text-forest-600 border-forest-200 dark:bg-forest-700/20 dark:text-forest-200"
                            : "bg-surface-muted text-ink-muted border-border-warm"
                        }`}
                      >
                        {v.isActive ? "Aktif" : "Nonaktif"}
                      </button>
                    </div>

                    <h3 className="font-heading font-bold text-ink-primary text-sm leading-snug">
                      {v.title}
                    </h3>
                    {v.description && (
                      <p className="text-xs text-ink-secondary line-clamp-2">
                        {v.description}
                      </p>
                    )}

                    <div className="p-2.5 bg-surface-canvas rounded-xl border border-border-warm flex items-center justify-between text-xs tabular-nums">
                      <span className="text-ink-muted">Potongan</span>
                      <span className="font-heading font-bold text-brand-600 dark:text-brand-400">
                        {v.discountType === "percent"
                          ? `${v.discountValue}%${
                              v.maxDiscount
                                ? ` (Maks ${v.maxDiscount.toLocaleString("id-ID")})`
                                : ""
                            }`
                          : `Rp ${(v.discountValue || 0).toLocaleString("id-ID")}`}
                      </span>
                    </div>

                    {v.minSubtotal && v.minSubtotal > 0 ? (
                      <div className="flex items-center justify-between text-[11px] text-ink-muted tabular-nums">
                        <span>Min. Belanja</span>
                        <span className="font-semibold text-ink-primary">
                          Rp {v.minSubtotal.toLocaleString("id-ID")}
                        </span>
                      </div>
                    ) : null}
                  </div>

                  <div className="mt-3.5 pt-2.5 border-t border-border-warm flex items-center justify-between">
                    <span className="text-[11px] text-ink-muted tabular-nums">
                      Exp: {v.validUntil || "Selamanya"}
                    </span>
                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleOpenEditForm(v)}
                        className="h-7.5 w-7.5 rounded-xl text-ink-muted hover:text-ink-primary cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" strokeWidth={1.85} />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleDelete(v)}
                        className="h-7.5 w-7.5 rounded-xl text-ink-muted hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" strokeWidth={1.85} />
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {!isFormOpen && (
          <div className="px-5 py-3.5 border-t border-border-warm flex justify-end shrink-0 bg-surface-card">
            <Button
              onClick={onClose}
              className="rounded-xl px-6 h-9.5 text-xs font-semibold bg-[#181412] hover:bg-[#2E2723] text-white dark:bg-brand-500 cursor-pointer"
            >
              Tutup
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
