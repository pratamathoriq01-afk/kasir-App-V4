"use client";

import { useState } from "react";
import { useCartStore } from "@/store/cart-store";
import { Voucher } from "@/types";
import VoucherPickerModal from "./VoucherPickerModal";
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Trash2,
  Plus,
  Minus,
  ShoppingCart,
  Tag,
  Utensils,
  ShoppingBag,
  Ticket,
  Check,
  X,
  Sparkles,
  ArrowRight,
} from "lucide-react";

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
    setCustomerName,
    setOrderType,
    setTableNumber,
    setDiscount,
    setVoucher,
    updateQty,
    removeItem,
    clearCart,
    getSubtotal,
    getDiscountAmount,
    getTotal,
  } = useCartStore();

  const [voucherCodeInput, setVoucherCodeInput] = useState("");
  const [voucherError, setVoucherError] = useState("");
  const [voucherSuccess, setVoucherSuccess] = useState("");
  const [claiming, setClaiming] = useState(false);
  const [isVoucherPickerOpen, setIsVoucherPickerOpen] = useState(false);

  const subtotal = getSubtotal();
  const discountAmount = getDiscountAmount();
  const total = getTotal();

  const handleClaimVoucher = async (e: React.FormEvent) => {
    e.preventDefault();
    setVoucherError("");
    setVoucherSuccess("");

    if (!voucherCodeInput.trim()) return;

    setClaiming(true);
    try {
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
      } else {
        setVoucherError(data.message || "Voucher tidak valid.");
      }
    } catch {
      setVoucherError("Gagal memproses klaim voucher.");
    } finally {
      setClaiming(false);
    }
  };

  const handleSelectVoucherFromPicker = (voucher: Voucher, calculatedDiscountAmount: number) => {
    setVoucher(voucher, calculatedDiscountAmount);
    setVoucherSuccess(`Voucher ${voucher.code} berhasil digunakan!`);
    setVoucherError("");
  };

  const handleRemoveVoucher = () => {
    setVoucher(null);
    setVoucherSuccess("");
    setVoucherError("");
  };

  return (
    <Card className="flex flex-col h-full rounded-2xl border-border shadow-xs overflow-hidden transition-colors bg-card">
      {/* Header Cart */}
      <CardHeader className="p-3.5 sm:p-4 border-b border-border bg-muted/40 flex-row items-center justify-between space-y-0">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-primary/10 text-primary">
            <ShoppingCart className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <div>
            <CardTitle className="text-sm sm:text-base font-bold text-foreground">
              Keranjang Pesanan
            </CardTitle>
            <div className="flex items-center gap-1.5 mt-0.5">
              <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                {items.length} jenis
              </Badge>
              <span className="text-[11px] text-muted-foreground">
                ({items.reduce((acc, it) => acc + it.qty, 0)} porsi)
              </span>
            </div>
          </div>
        </div>

        {items.length > 0 && (
          <Button
            variant="ghost"
            size="sm"
            onClick={clearCart}
            className="text-xs text-destructive hover:text-destructive hover:bg-destructive/10 h-8 px-2.5 gap-1.5 cursor-pointer rounded-lg"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Kosongkan</span>
          </Button>
        )}
      </CardHeader>

      {/* Customer & Order Type Selector */}
      <div className="p-3 sm:p-3.5 bg-muted/20 border-b border-border grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
        {/* Customer Name */}
        <div>
          <label className="block text-[11px] font-semibold text-muted-foreground mb-1">
            Nama Pemesan
          </label>
          <Input
            type="text"
            placeholder="misal: Pelanggan 1 / Meja 05"
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            className="h-8 text-xs font-medium bg-background border-input rounded-lg"
          />
        </div>

        {/* Order Type Tabs Selector */}
        <div>
          <label className="block text-[11px] font-semibold text-muted-foreground mb-1">
            Tipe Pesanan
          </label>
          <Tabs
            value={orderType}
            onValueChange={(val) => setOrderType(val as "dine-in" | "takeaway")}
            className="w-full"
          >
            <TabsList className="grid grid-cols-2 w-full h-8 p-0.5 bg-muted rounded-lg">
              <TabsTrigger
                value="dine-in"
                className="text-[11px] font-semibold flex items-center justify-center gap-1.5 py-1 rounded-md"
              >
                <Utensils className="w-3 h-3" />
                <span>Dine-In</span>
              </TabsTrigger>
              <TabsTrigger
                value="takeaway"
                className="text-[11px] font-semibold flex items-center justify-center gap-1.5 py-1 rounded-md"
              >
                <ShoppingBag className="w-3 h-3" />
                <span>Bungkus</span>
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        {/* Table Number (If Dine-In) */}
        {orderType === "dine-in" && (
          <div className="sm:col-span-2 pt-1 flex items-center gap-2">
            <span className="text-[11px] font-semibold text-muted-foreground whitespace-nowrap">
              No. Meja:
            </span>
            <Input
              type="text"
              placeholder="01"
              value={tableNumber}
              onChange={(e) => setTableNumber(e.target.value)}
              className="w-20 h-7 text-center font-bold text-xs bg-background border-input rounded-lg"
            />
          </div>
        )}
      </div>

      {/* Cart Item List */}
      <CardContent className="flex-1 overflow-y-auto p-3 space-y-2.5">
        {items.length === 0 ? (
          <div className="h-full min-h-[180px] flex flex-col items-center justify-center text-muted-foreground p-6 text-center">
            <div className="p-4 rounded-full bg-muted/60 mb-3">
              <ShoppingCart className="w-8 h-8 stroke-1 text-muted-foreground/60" />
            </div>
            <p className="text-sm font-semibold text-foreground">Keranjang Masih Kosong</p>
            <p className="text-xs text-muted-foreground mt-1 max-w-[200px]">
              Klik menu di sebelah kiri untuk menambah item ke pesanan
            </p>
          </div>
        ) : (
          items.map((item) => {
            const lineId = item.id || item.menuItem.id;
            const addOnsExtra = (item.selectedAddOns || []).reduce((s, a) => s + (a.price || 0), 0);
            const unitPrice = Number(item.menuItem.price) + addOnsExtra;

            return (
              <div
                key={lineId}
                className="group bg-card/80 hover:bg-muted/40 p-2.5 rounded-xl border border-border flex items-center justify-between gap-2.5 transition-all shadow-xs"
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  {item.menuItem.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={item.menuItem.imageUrl}
                      alt={item.menuItem.name}
                      className="w-10 h-10 rounded-lg object-cover shrink-0 border border-border/80"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-lg bg-muted/80 border border-border flex items-center justify-center text-lg shrink-0">
                      {item.menuItem.category === "Makanan"
                        ? "🍽️"
                        : item.menuItem.category === "Minuman"
                        ? "🥤"
                        : "🍟"}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <h4 className="font-semibold text-foreground text-xs truncate leading-tight">
                      {item.menuItem.name}
                    </h4>

                    {/* Add-On Chips Display */}
                    {item.selectedAddOns && item.selectedAddOns.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-1">
                        {item.selectedAddOns.map((addon) => (
                          <Badge
                            key={addon.id}
                            variant="secondary"
                            className="text-[9.5px] px-1.5 py-0 font-medium bg-primary/10 text-primary border-primary/20"
                          >
                            + {addon.name}
                          </Badge>
                        ))}
                      </div>
                    )}

                    <div className="mt-0.5 text-[11px] text-muted-foreground font-mono font-medium">
                      Rp {unitPrice.toLocaleString("id-ID")}
                    </div>
                  </div>
                </div>

                {/* Quantity Controls */}
                <div className="flex items-center gap-1.5 shrink-0">
                  <div className="flex items-center border border-border rounded-lg bg-background overflow-hidden shadow-xs">
                    <button
                      type="button"
                      onClick={() => updateQty(lineId, item.qty - 1)}
                      className="w-7 h-7 flex items-center justify-center hover:bg-muted text-foreground transition-colors active:scale-95 cursor-pointer"
                      title="Kurangi jumlah"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-6 text-center text-xs font-bold text-foreground font-mono">
                      {item.qty}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateQty(lineId, item.qty + 1)}
                      className="w-7 h-7 flex items-center justify-center hover:bg-muted text-foreground transition-colors active:scale-95 cursor-pointer"
                      title="Tambah jumlah"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => removeItem(lineId)}
                    className="w-7 h-7 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-lg cursor-pointer"
                    title="Hapus menu dari keranjang"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </div>
            );
          })
        )}
      </CardContent>

      {/* Digital Voucher Claim Section */}
      <div className="p-3 bg-muted/30 border-t border-border space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-foreground uppercase tracking-wider flex items-center gap-1.5">
            <Ticket className="w-3.5 h-3.5 text-amber-500" /> Voucher Diskon
          </span>

          <div className="flex items-center gap-2">
            {!appliedVoucher && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsVoucherPickerOpen(true)}
                className="h-7 text-[11px] font-semibold gap-1 rounded-lg border-primary/30 text-primary hover:bg-primary/10 cursor-pointer"
              >
                <Sparkles className="w-3 h-3 text-amber-500" /> Pilih (1-Click)
              </Button>
            )}
            {appliedVoucher && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleRemoveVoucher}
                className="h-6 text-[10px] text-destructive hover:text-destructive hover:bg-destructive/10 px-1.5 gap-0.5 cursor-pointer"
              >
                <X className="w-3 h-3" /> Lepas
              </Button>
            )}
          </div>
        </div>

        {appliedVoucher ? (
          <div className="bg-emerald-500/10 border border-emerald-500/30 p-2.5 rounded-xl flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-1 bg-emerald-600 text-white rounded-md">
                <Check className="w-3.5 h-3.5 stroke-[3]" />
              </div>
              <div>
                <span className="font-mono font-bold text-xs text-foreground block">
                  {appliedVoucher.code}
                </span>
                <span className="text-[10px] text-muted-foreground font-medium">
                  {appliedVoucher.title}
                </span>
              </div>
            </div>
            <span className="text-xs font-mono font-extrabold text-emerald-600 dark:text-emerald-400">
              -Rp {discountAmount.toLocaleString("id-ID")}
            </span>
          </div>
        ) : (
          <form onSubmit={handleClaimVoucher} className="flex gap-1.5">
            <Input
              type="text"
              placeholder="Ketik kode promo voucher..."
              value={voucherCodeInput}
              onChange={(e) => setVoucherCodeInput(e.target.value)}
              className="flex-1 h-8 text-xs uppercase font-mono font-bold bg-background border-input rounded-lg"
            />
            <Button
              type="submit"
              size="sm"
              disabled={claiming || !voucherCodeInput.trim()}
              className="h-8 text-xs font-bold px-3 rounded-lg cursor-pointer"
            >
              {claiming ? "..." : "Klaim"}
            </Button>
          </form>
        )}

        {voucherError && (
          <p className="text-[11px] font-medium text-destructive animate-in fade-in">
            ⚠️ {voucherError}
          </p>
        )}
        {voucherSuccess && (
          <p className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 animate-in fade-in">
            🎉 {voucherSuccess}
          </p>
        )}
      </div>

      {/* Cart Footer Calculations & Payment Action */}
      <CardFooter className="p-3.5 sm:p-4 bg-muted/40 border-t border-border flex flex-col space-y-3">
        {/* Manual Discount Row */}
        <div className="w-full flex items-center justify-between gap-2 text-xs">
          <span className="text-muted-foreground flex items-center gap-1.5 font-medium">
            <Tag className="w-3.5 h-3.5 text-amber-500" /> Diskon Manual
          </span>
          <div className="flex items-center gap-1.5">
            <select
              value={discountType || ""}
              onChange={(e) => {
                const val = e.target.value as "percent" | "fixed" | "";
                setDiscount(val || null, discountValue);
              }}
              className="h-7 bg-background border border-input text-foreground text-xs rounded-lg px-2 py-0.5 outline-none font-medium transition-colors"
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
                onChange={(e) => setDiscount(discountType, Number(e.target.value))}
                className="w-16 h-7 bg-background border-input text-foreground text-xs rounded-lg px-2 py-0.5 font-mono text-center font-bold"
              />
            )}
          </div>
        </div>

        {/* Financial Breakdown */}
        <div className="w-full space-y-1.5 text-xs border-t border-border/80 pt-2.5 text-muted-foreground">
          <div className="flex justify-between">
            <span>Subtotal</span>
            <span className="font-mono text-foreground font-medium">
              Rp {subtotal.toLocaleString("id-ID")}
            </span>
          </div>

          {discountAmount > 0 && (
            <div className="flex justify-between text-amber-600 dark:text-amber-400 font-medium">
              <span>Diskon ({appliedVoucher ? `Voucher ${appliedVoucher.code}` : "Manual"})</span>
              <span className="font-mono font-bold">
                - Rp {discountAmount.toLocaleString("id-ID")}
              </span>
            </div>
          )}

          <Separator className="my-1.5" />

          <div className="flex justify-between items-center text-sm font-bold text-foreground pt-0.5">
            <span>Total Tagihan</span>
            <span className="font-mono text-base font-extrabold text-primary">
              Rp {total.toLocaleString("id-ID")}
            </span>
          </div>
        </div>

        {/* Submit Payment Button */}
        <Button
          disabled={items.length === 0}
          onClick={onOpenPaymentModal}
          size="lg"
          className="w-full h-12 text-sm font-bold rounded-xl shadow-md transition-all active:scale-[0.99] flex items-center justify-between px-4 cursor-pointer"
        >
          <span className="flex items-center gap-1.5">
            Bayar Sekarang
            <ArrowRight className="w-4 h-4" />
          </span>
          <span className="font-mono bg-primary-foreground/20 text-primary-foreground px-2.5 py-1 rounded-lg text-xs font-extrabold tracking-tight">
            Rp {total.toLocaleString("id-ID")}
          </span>
        </Button>
      </CardFooter>

      {/* 1-Click Voucher Picker Modal */}
      <VoucherPickerModal
        isOpen={isVoucherPickerOpen}
        subtotal={subtotal}
        onClose={() => setIsVoucherPickerOpen(false)}
        onSelectVoucher={handleSelectVoucherFromPicker}
      />
    </Card>
  );
}
