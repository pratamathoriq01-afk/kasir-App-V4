"use client";

import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useCartStore } from "@/store/cart-store";
import { Voucher } from "@/types";
import { isDemoMode, getDemoVouchers } from "@/lib/demo-mode";
import { CategoryIcon } from "@/lib/category-icons";
import VoucherPickerModal from "./VoucherPickerModal";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  Trash2,
  Plus,
  Minus,
  ShoppingBag,
  Tag,
  UtensilsCrossed,
  Ticket,
  Check,
  X,
  Sparkles,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  ReceiptText,
  PauseCircle,
  PlayCircle,
  Clock3,
  MessageSquarePlus,
} from "lucide-react";
import { toast } from "sonner";

const KITCHEN_NOTE_CHIPS = [
  "Tidak Pedas",
  "Pedas Sedang",
  "Sambal Pisah",
  "Es Sedikit",
  "Tanpa Sayur",
];

interface CartSectionProps {
  onOpenPaymentModal: () => void;
}

export default function CartSection({ onOpenPaymentModal }: CartSectionProps) {
  const {
    items,
    customerName,
    orderType,
    tableNumber,
    discountType,
    discountValue,
    appliedVoucher,
    heldOrders,
    setCustomerName,
    setOrderType,
    setTableNumber,
    setDiscount,
    setVoucher,
    updateQty,
    updateNotes,
    removeItem,
    clearCart,
    hydrateHeldOrders,
    holdCurrentOrder,
    resumeHeldOrder,
    deleteHeldOrder,
    getSubtotal,
    getDiscountAmount,
    getTotal,
  } = useCartStore();

  const [voucherCodeInput, setVoucherCodeInput] = useState("");
  const [voucherError, setVoucherError] = useState("");
  const [voucherSuccess, setVoucherSuccess] = useState("");
  const [claiming, setClaiming] = useState(false);
  const [isVoucherPickerOpen, setIsVoucherPickerOpen] = useState(false);
  const [showHeldDrawer, setShowHeldDrawer] = useState(false);
  const [editingNoteLineId, setEditingNoteLineId] = useState<string | null>(
    null
  );

  const itemsListRef = useRef<HTMLDivElement>(null);
  const prevItemCountRef = useRef<number>(items.length);

  const subtotal = getSubtotal();
  const discountAmount = getDiscountAmount();
  const total = getTotal();
  const totalQty = items.reduce((acc, it) => acc + it.qty, 0);

  // Hydrate persisted held bills asynchronously (React 19 Compiler compliant)
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      hydrateHeldOrders();
    });
    return () => cancelAnimationFrame(id);
  }, [hydrateHeldOrders]);

  // Auto-scroll independent bill list smoothly whenever a new item is added
  useEffect(() => {
    if (items.length > prevItemCountRef.current && itemsListRef.current) {
      itemsListRef.current.scrollTo({
        top: itemsListRef.current.scrollHeight,
        behavior: "smooth",
      });
    }
    prevItemCountRef.current = items.length;
  }, [items.length]);

  const handleHoldBill = () => {
    const held = holdCurrentOrder();
    if (held) {
      setShowHeldDrawer(false);
      toast.success(`Bill "${held.label}" disimpan sementara`, {
        description: `${held.itemCount} porsi • Rp ${held.total.toLocaleString(
          "id-ID"
        )}`,
      });
    }
  };

  const handleResumeHeld = (heldId: string) => {
    const resumed = resumeHeldOrder(heldId);
    if (resumed) {
      setShowHeldDrawer(false);
      toast.success(`Bill "${resumed.label}" dipanggil kembali`);
    }
  };

  const handleClaimVoucher = async (e: React.FormEvent) => {
    e.preventDefault();
    setVoucherError("");
    setVoucherSuccess("");

    if (!voucherCodeInput.trim()) return;

    setClaiming(true);
    try {
      if (isDemoMode()) {
        const cleanCode = voucherCodeInput.trim().toUpperCase();
        const found = getDemoVouchers().find(
          (v) => v.code.toUpperCase() === cleanCode && v.isActive !== false
        );
        if (!found) {
          setVoucherError("Voucher demo tidak ditemukan. Coba HEMAT10 atau PROMO5K.");
        } else if (subtotal < found.minSubtotal) {
          setVoucherError(
            `Minimal belanja Rp ${found.minSubtotal.toLocaleString("id-ID")}.`
          );
        } else {
          const disc =
            found.discountType === "fixed"
              ? Math.min(found.discountValue, subtotal)
              : Math.min(
                  Math.round((subtotal * found.discountValue) / 100),
                  found.maxDiscount ?? subtotal
                );
          setVoucher(found, disc);
          setVoucherSuccess(`Voucher demo ${found.code} diterapkan`);
          setVoucherCodeInput("");
          toast.success(`Voucher ${found.code} diterapkan`);
        }
        return;
      }

      const res = await fetch("/api/vouchers/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: voucherCodeInput.trim(),
          subtotal,
        }),
      });

      const data = await res.json();
      if (data.valid && data.voucher) {
        setVoucher(data.voucher, data.discountAmount);
        setVoucherSuccess(data.message);
        setVoucherCodeInput("");
        toast.success(`Voucher ${data.voucher.code} diterapkan`);
      } else {
        setVoucherError(data.message || "Voucher tidak valid.");
      }
    } catch {
      setVoucherError("Gagal memproses klaim voucher.");
    } finally {
      setClaiming(false);
    }
  };

  const handleSelectVoucherFromPicker = (
    voucher: Voucher,
    calculatedDiscountAmount: number
  ) => {
    setVoucher(voucher, calculatedDiscountAmount);
    setVoucherSuccess(`Voucher ${voucher.code} aktif`);
    setVoucherError("");
    toast.success(`Voucher ${voucher.code} diterapkan`);
  };

  const handleRemoveVoucher = () => {
    setVoucher(null);
    setVoucherSuccess("");
    setVoucherError("");
    toast.info("Voucher dilepas dari pesanan");
  };

  const appendNoteChip = (lineId: string, currentNotes: string | undefined, chip: string) => {
    const trimmed = (currentNotes || "").trim();
    if (trimmed.toLowerCase().includes(chip.toLowerCase())) return;
    const next = trimmed ? `${trimmed}, ${chip}` : chip;
    updateNotes(lineId, next);
  };

  return (
    <div className="flex flex-col h-full min-h-0 rounded-2xl lg:rounded-3xl border border-border-warm bg-surface-card shadow-ambient overflow-hidden transition-colors">
      {/* Pinned Top Header — Warm Grounded Surface */}
      <div className="px-4 py-3 bg-[#FAF6F1] dark:bg-[#221D19] border-b border-border-warm flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-brand-500 text-white flex items-center justify-center shrink-0 shadow-xs">
            <ReceiptText className="w-4 h-4" strokeWidth={1.9} />
          </div>
          <div className="min-w-0">
            <h2 className="font-heading text-sm font-bold text-ink-primary leading-tight truncate">
              Struk Pesanan
            </h2>
            <p className="text-[11px] text-ink-muted tabular-nums mt-0.5">
              {items.length} menu • {totalQty} porsi
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {heldOrders.length > 0 && (
            <button
              type="button"
              onClick={() => setShowHeldDrawer((prev) => !prev)}
              className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1.5 rounded-xl border transition-colors cursor-pointer tabular-nums ${
                showHeldDrawer
                  ? "bg-[#181412] text-white border-[#181412] dark:bg-brand-500 dark:border-brand-500"
                  : "bg-gold-50 text-gold-700 border-gold-200 hover:bg-gold-100/70 dark:bg-gold-600/15 dark:text-gold-100 dark:border-gold-500/30"
              }`}
              title="Lihat bill yang sedang ditahan"
            >
              <Clock3 className="w-3.5 h-3.5" strokeWidth={1.9} />
              <span>Tertahan ({heldOrders.length})</span>
            </button>
          )}

          {items.length > 0 && (
            <>
              <button
                type="button"
                onClick={handleHoldBill}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-ink-secondary hover:text-ink-primary bg-surface-card hover:bg-surface-muted border border-border-warm px-2.5 py-1.5 rounded-xl transition-colors cursor-pointer"
                title="Tahan bill sementara (Park Order)"
              >
                <PauseCircle className="w-3.5 h-3.5 text-gold-600" strokeWidth={1.9} />
                <span className="hidden sm:inline">Tahan</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  clearCart();
                  toast.info("Keranjang dikosongkan");
                }}
                className="inline-flex items-center justify-center w-8 h-8 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-xl transition-colors cursor-pointer"
                title="Kosongkan struk"
              >
                <Trash2 className="w-3.5 h-3.5" strokeWidth={1.85} />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Collapsible Held Bills Panel */}
      <AnimatePresence initial={false}>
        {showHeldDrawer && heldOrders.length > 0 && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="overflow-hidden border-b border-border-warm bg-gold-50/50 dark:bg-gold-600/10 shrink-0"
          >
            <div className="p-3 space-y-2 max-h-48 overflow-y-auto">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-gold-700 dark:text-gold-200">
                  Antrean Bill Tertahan ({heldOrders.length})
                </span>
                <button
                  type="button"
                  onClick={() => setShowHeldDrawer(false)}
                  className="text-ink-muted hover:text-ink-primary cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              {heldOrders.map((h) => (
                <div
                  key={h.id}
                  className="bg-surface-card p-2.5 rounded-xl border border-border-warm flex items-center justify-between gap-2 shadow-xs"
                >
                  <div className="min-w-0">
                    <p className="font-heading text-xs font-bold text-ink-primary truncate">
                      {h.label}
                    </p>
                    <p className="text-[10.5px] text-ink-muted tabular-nums">
                      {h.itemCount} porsi • Rp {h.total.toLocaleString("id-ID")} •{" "}
                      {new Date(h.heldAt).toLocaleTimeString("id-ID", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleResumeHeld(h.id)}
                      className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg bg-brand-500 hover:bg-brand-600 text-white text-[11px] font-semibold cursor-pointer"
                    >
                      <PlayCircle className="w-3 h-3" />
                      <span>Lanjutkan</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        deleteHeldOrder(h.id);
                        toast.info(`Bill "${h.label}" dihapus`);
                      }}
                      className="w-7 h-7 flex items-center justify-center rounded-lg text-ink-muted hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                      title="Hapus bill tertahan"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Pinned Customer & Service Controls */}
      <div className="px-4 py-2.5 bg-surface-card border-b border-border-warm space-y-2 shrink-0">
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-[10.5px] font-semibold text-ink-secondary mb-1">
              Nama Pelanggan
            </label>
            <Input
              type="text"
              placeholder="Pelanggan / Meja"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              className="h-8 text-xs font-medium bg-surface-canvas border-border-warm rounded-xl"
            />
          </div>

          <div>
            <label className="block text-[10.5px] font-semibold text-ink-secondary mb-1">
              Tipe Pesanan
            </label>
            <div className="grid grid-cols-2 bg-surface-muted p-0.5 rounded-xl border border-border-warm h-8">
              <button
                type="button"
                onClick={() => setOrderType("dine-in")}
                className={`flex items-center justify-center gap-1 rounded-[10px] text-[11px] font-semibold transition-all cursor-pointer ${
                  orderType === "dine-in"
                    ? "bg-[#181412] text-white dark:bg-brand-500 shadow-xs"
                    : "text-ink-secondary hover:text-ink-primary"
                }`}
              >
                <UtensilsCrossed className="w-3 h-3" strokeWidth={1.85} />
                <span>Dine-In</span>
              </button>
              <button
                type="button"
                onClick={() => setOrderType("takeaway")}
                className={`flex items-center justify-center gap-1 rounded-[10px] text-[11px] font-semibold transition-all cursor-pointer ${
                  orderType === "takeaway"
                    ? "bg-[#181412] text-white dark:bg-brand-500 shadow-xs"
                    : "text-ink-secondary hover:text-ink-primary"
                }`}
              >
                <ShoppingBag className="w-3 h-3" strokeWidth={1.85} />
                <span>Bungkus</span>
              </button>
            </div>
          </div>
        </div>

        {orderType === "dine-in" && (
          <div className="flex items-center justify-between gap-2 pt-0.5">
            <span className="text-[11px] font-medium text-ink-secondary">
              Nomor Meja
            </span>
            <Input
              type="text"
              placeholder="01"
              value={tableNumber}
              onChange={(e) => setTableNumber(e.target.value)}
              className="w-24 h-7 text-center font-semibold text-xs bg-surface-canvas border-border-warm rounded-xl tabular-nums"
            />
          </div>
        )}
      </div>

      {/* Independent Scrollable Items Area — Strictly Constrained */}
      <div
        ref={itemsListRef}
        className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2 bg-surface-canvas/55"
      >
        {items.length === 0 ? (
          <div className="h-full min-h-[150px] flex flex-col items-center justify-center text-center px-4 py-4">
            <div className="w-12 h-12 rounded-2xl bg-surface-card border border-border-warm shadow-soft-card flex items-center justify-center text-brand-500 mb-3">
              <ShoppingBag className="w-5 h-5" strokeWidth={1.75} />
            </div>
            <p className="font-heading text-sm font-bold text-ink-primary">
              Kasir Siap Menerima Pesanan
            </p>
            <p className="text-xs text-ink-muted mt-1 max-w-[240px] leading-relaxed">
              Ketuk kartu menu di panel kiri untuk menambahkan item, varian, atau
              gunakan <kbd className="px-1 py-0.5 rounded bg-surface-card border border-border-warm font-mono text-[10px]">/</kbd> untuk cari cepat.
            </p>

            {/* Quick Resume Held Bills directly inside Empty State */}
            {heldOrders.length > 0 && (
              <div className="w-full mt-4 pt-3 border-t border-border-warm text-left space-y-1.5">
                <span className="text-[10.5px] font-bold uppercase tracking-wider text-gold-700 dark:text-gold-200 flex items-center gap-1">
                  <Clock3 className="w-3 h-3" />
                  Panggil Bill Tertahan ({heldOrders.length})
                </span>
                {heldOrders.slice(0, 2).map((h) => (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => handleResumeHeld(h.id)}
                    className="w-full bg-surface-card hover:border-brand-300 p-2.5 rounded-xl border border-border-warm flex items-center justify-between gap-2 transition-all cursor-pointer shadow-xs text-left"
                  >
                    <div className="min-w-0">
                      <p className="font-heading text-xs font-bold text-ink-primary truncate">
                        {h.label}
                      </p>
                      <p className="text-[10.5px] text-ink-muted tabular-nums">
                        {h.itemCount} porsi • Rp {h.total.toLocaleString("id-ID")}
                      </p>
                    </div>
                    <span className="text-[11px] font-semibold text-brand-600 shrink-0 inline-flex items-center gap-1">
                      <PlayCircle className="w-3.5 h-3.5" />
                      Buka
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <AnimatePresence initial={false}>
            {items.map((item) => {
              const lineId = item.id || item.menuItem.id;
              const addOnsExtra = (item.selectedAddOns || []).reduce(
                (s, a) => s + (a.price || 0),
                0
              );
              const unitPrice = Number(item.menuItem.price) + addOnsExtra;
              const lineTotal = unitPrice * item.qty;
              const isEditingNote = editingNoteLineId === lineId;

              return (
                <motion.div
                  key={lineId}
                  layout
                  initial={{ opacity: 0, y: 8, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={{ duration: 0.16 }}
                  className="group bg-surface-card hover:border-brand-200 p-2.5 rounded-2xl border border-border-warm shadow-xs space-y-2 transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5 min-w-0 flex-1">
                      {item.menuItem.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={item.menuItem.imageUrl}
                          alt={item.menuItem.name}
                          className="w-10 h-10 rounded-xl object-cover shrink-0 border border-border-warm"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-xl bg-surface-muted border border-border-warm flex items-center justify-center text-ink-muted shrink-0">
                          <CategoryIcon
                            category={item.menuItem.category}
                            className="w-4 h-4"
                            strokeWidth={1.85}
                          />
                        </div>
                      )}

                      <div className="min-w-0 flex-1">
                        <h4 className="font-heading font-semibold text-ink-primary text-xs truncate leading-snug">
                          {item.menuItem.name}
                        </h4>

                        {item.selectedAddOns && item.selectedAddOns.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-1">
                            {item.selectedAddOns.map((addon) => (
                              <span
                                key={addon.id}
                                className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-medium bg-brand-50 text-brand-600 border border-brand-100 dark:bg-brand-500/15 dark:text-brand-300 dark:border-brand-500/25"
                              >
                                + {addon.name}
                              </span>
                            ))}
                          </div>
                        )}

                        {item.notes && !isEditingNote && (
                          <button
                            type="button"
                            onClick={() => setEditingNoteLineId(lineId)}
                            className="mt-1 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-gold-50 dark:bg-gold-600/15 text-gold-700 dark:text-gold-200 border border-gold-200/70 text-[10px] font-medium max-w-full truncate cursor-pointer"
                          >
                            <span className="truncate">Catatan: {item.notes}</span>
                          </button>
                        )}

                        <div className="mt-1 flex items-center gap-1.5 text-[11px] tabular-nums">
                          <span className="font-semibold text-ink-primary">
                            Rp {lineTotal.toLocaleString("id-ID")}
                          </span>
                          {item.qty > 1 && (
                            <span className="text-[10px] text-ink-muted">
                              (@ Rp {unitPrice.toLocaleString("id-ID")})
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Stepper + Note + Delete */}
                    <div className="flex items-center gap-1 shrink-0 pt-0.5">
                      <button
                        type="button"
                        onClick={() =>
                          setEditingNoteLineId(isEditingNote ? null : lineId)
                        }
                        className={`w-7 h-7 flex items-center justify-center rounded-xl transition-colors cursor-pointer ${
                          isEditingNote || item.notes
                            ? "text-gold-600 bg-gold-50 dark:bg-gold-600/15"
                            : "text-ink-muted hover:text-ink-primary hover:bg-surface-muted"
                        }`}
                        title="Catatan dapur (level pedas / request)"
                      >
                        <MessageSquarePlus className="w-3.5 h-3.5" strokeWidth={1.85} />
                      </button>

                      <div className="flex items-center border border-border-warm rounded-xl bg-surface-canvas overflow-hidden">
                        <button
                          type="button"
                          onClick={() => updateQty(lineId, item.qty - 1)}
                          className="w-7 h-7 flex items-center justify-center hover:bg-surface-muted text-ink-primary transition-colors cursor-pointer"
                          title="Kurangi jumlah"
                        >
                          <Minus className="w-3 h-3" strokeWidth={2.2} />
                        </button>
                        <span className="w-6 text-center text-xs font-bold text-ink-primary tabular-nums">
                          {item.qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQty(lineId, item.qty + 1)}
                          className="w-7 h-7 flex items-center justify-center hover:bg-surface-muted text-ink-primary transition-colors cursor-pointer"
                          title="Tambah jumlah"
                        >
                          <Plus className="w-3 h-3" strokeWidth={2.2} />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => removeItem(lineId)}
                        className="w-7 h-7 flex items-center justify-center text-ink-muted hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-xl transition-colors cursor-pointer"
                        title="Hapus item"
                      >
                        <Trash2 className="w-3.5 h-3.5" strokeWidth={1.85} />
                      </button>
                    </div>
                  </div>

                  {/* Inline Kitchen Note Editor + Quick Chips */}
                  {isEditingNote && (
                    <div className="pt-2 border-t border-border-warm/70 space-y-1.5">
                      <div className="flex items-center gap-1.5">
                        <Input
                          type="text"
                          placeholder="Catatan dapur (misal: sambal pisah)..."
                          value={item.notes || ""}
                          onChange={(e) => updateNotes(lineId, e.target.value)}
                          className="h-7 text-[11px] bg-surface-canvas border-border-warm rounded-lg flex-1"
                        />
                        <button
                          type="button"
                          onClick={() => setEditingNoteLineId(null)}
                          className="h-7 px-2.5 rounded-lg bg-[#181412] dark:bg-brand-500 text-white text-[10.5px] font-semibold cursor-pointer"
                        >
                          Selesai
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {KITCHEN_NOTE_CHIPS.map((chip) => (
                          <button
                            key={chip}
                            type="button"
                            onClick={() => appendNoteChip(lineId, item.notes, chip)}
                            className="px-2 py-0.5 rounded-md bg-surface-muted hover:bg-brand-50 hover:text-brand-600 border border-border-warm text-[10px] font-medium text-ink-secondary transition-colors cursor-pointer"
                          >
                            + {chip}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </motion.div>
              );
            })}
          </AnimatePresence>
        )}
      </div>

      {/* Pinned Voucher Strip */}
      <div className="px-4 py-2 bg-surface-card border-t border-border-warm space-y-1.5 shrink-0">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold text-ink-secondary flex items-center gap-1.5">
            <Ticket className="w-3.5 h-3.5 text-brand-500" strokeWidth={1.85} />
            Voucher Promo
          </span>

          {!appliedVoucher ? (
            <button
              type="button"
              onClick={() => setIsVoucherPickerOpen(true)}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand-600 hover:text-brand-700 cursor-pointer"
            >
              <Sparkles className="w-3 h-3" strokeWidth={2} />
              <span>Pilih Voucher</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleRemoveVoucher}
              className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-rose-600 hover:text-rose-700 cursor-pointer"
            >
              <X className="w-3 h-3" strokeWidth={2} />
              <span>Lepas</span>
            </button>
          )}
        </div>

        {appliedVoucher ? (
          <div className="bg-forest-50 dark:bg-forest-700/20 border border-forest-200 dark:border-forest-600/40 px-2.5 py-1.5 rounded-xl flex items-center justify-between">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-5 h-5 rounded-full bg-forest-600 text-white flex items-center justify-center shrink-0">
                <Check className="w-3 h-3" strokeWidth={2.5} />
              </div>
              <span className="font-mono font-bold text-[11px] text-forest-700 dark:text-forest-100 truncate">
                {appliedVoucher.code}
              </span>
            </div>
            <span className="text-xs font-bold tabular-nums text-forest-600 dark:text-forest-200 shrink-0 ml-2">
              -Rp {discountAmount.toLocaleString("id-ID")}
            </span>
          </div>
        ) : (
          <form onSubmit={handleClaimVoucher} className="flex gap-1.5">
            <Input
              type="text"
              placeholder="Kode voucher..."
              value={voucherCodeInput}
              onChange={(e) => setVoucherCodeInput(e.target.value)}
              className="flex-1 h-8 text-xs uppercase font-mono font-semibold bg-surface-canvas border-border-warm rounded-xl"
            />
            <Button
              type="submit"
              size="sm"
              disabled={claiming || !voucherCodeInput.trim()}
              className="h-8 text-xs font-semibold px-3 rounded-xl bg-[#181412] hover:bg-[#2E2723] text-white dark:bg-brand-500 dark:hover:bg-brand-600 cursor-pointer"
            >
              {claiming ? "..." : "Klaim"}
            </Button>
          </form>
        )}

        {voucherError && (
          <p className="text-[11px] font-medium text-rose-600 flex items-center gap-1">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" strokeWidth={2} />
            <span>{voucherError}</span>
          </p>
        )}
        {voucherSuccess && !appliedVoucher && (
          <p className="text-[11px] font-medium text-forest-600 flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" strokeWidth={2} />
            <span>{voucherSuccess}</span>
          </p>
        )}
      </div>

      {/* Pinned Bottom Checkout Footer — Warm Grounded Surface */}
      <div className="px-4 py-3 bg-[#FAF6F1] dark:bg-[#221D19] border-t border-border-warm space-y-2.5 shrink-0">
        {/* Manual Discount */}
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="text-ink-secondary flex items-center gap-1.5 font-medium">
            <Tag className="w-3.5 h-3.5 text-ink-muted" strokeWidth={1.85} />
            Diskon Manual
          </span>
          <div className="flex items-center gap-1.5">
            <select
              value={discountType || ""}
              onChange={(e) => {
                const val = e.target.value as "percent" | "fixed" | "";
                setDiscount(val || null, discountValue);
              }}
              className="h-7 bg-surface-card border border-border-warm text-ink-primary text-[11px] rounded-lg px-2 outline-none font-medium cursor-pointer"
            >
              <option value="">Tidak ada</option>
              <option value="percent">% Persen</option>
              <option value="fixed">Rp Nominal</option>
            </select>
            {discountType && (
              <Input
                type="number"
                placeholder="0"
                value={discountValue || ""}
                onChange={(e) =>
                  setDiscount(discountType, Number(e.target.value))
                }
                className="w-16 h-7 bg-surface-card border-border-warm text-ink-primary text-xs rounded-lg px-2 text-center font-semibold tabular-nums"
              />
            )}
          </div>
        </div>

        {/* Totals */}
        <div className="space-y-1 text-xs pt-2 border-t border-border-warm">
          <div className="flex justify-between text-ink-secondary">
            <span>Subtotal</span>
            <span className="font-medium text-ink-primary tabular-nums">
              Rp {subtotal.toLocaleString("id-ID")}
            </span>
          </div>

          {discountAmount > 0 && (
            <div className="flex justify-between text-forest-600 dark:text-forest-200 font-medium">
              <span>
                Diskon ({appliedVoucher ? appliedVoucher.code : "Manual"})
              </span>
              <span className="font-semibold tabular-nums">
                -Rp {discountAmount.toLocaleString("id-ID")}
              </span>
            </div>
          )}

          <Separator className="my-1.5 bg-border-warm" />

          <div className="flex justify-between items-baseline">
            <span className="font-heading text-sm font-bold text-ink-primary">
              Total Tagihan
            </span>
            <span className="font-heading text-lg font-extrabold text-brand-600 dark:text-brand-400 tabular-nums">
              Rp {total.toLocaleString("id-ID")}
            </span>
          </div>
        </div>

        {/* Always-Visible Primary Payment CTA with F2 Shortcut Hint */}
        <Button
          disabled={items.length === 0}
          onClick={onOpenPaymentModal}
          size="lg"
          className="w-full h-11 text-sm font-bold rounded-xl bg-brand-500 hover:bg-brand-600 text-white shadow-[0_6px_18px_rgba(200,67,27,0.28)] transition-all active:scale-[0.99] flex items-center justify-between px-4 cursor-pointer disabled:opacity-45 disabled:shadow-none"
        >
          <span className="flex items-center gap-1.5">
            Proses Pembayaran
            <kbd className="hidden lg:inline-flex items-center px-1.5 py-0.5 rounded-md bg-white/15 text-[10px] font-mono font-semibold text-white/90">
              F2
            </kbd>
            <ArrowRight className="w-4 h-4" strokeWidth={2.2} />
          </span>
          <span className="bg-white/15 px-2.5 py-0.5 rounded-lg text-xs font-bold tabular-nums">
            Rp {total.toLocaleString("id-ID")}
          </span>
        </Button>
      </div>

      <VoucherPickerModal
        isOpen={isVoucherPickerOpen}
        subtotal={subtotal}
        onClose={() => setIsVoucherPickerOpen(false)}
        onSelectVoucher={handleSelectVoucherFromPicker}
      />
    </div>
  );
}
