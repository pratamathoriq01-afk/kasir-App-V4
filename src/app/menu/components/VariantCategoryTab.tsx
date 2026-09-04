"use client";

import React, { useState, useEffect } from "react";
import { AddOn } from "@/types";
import {
  getStoredAddOns,
  saveAddOnOptimistic,
  deleteAddOnOptimistic,
  subscribePOSSync,
} from "@/lib/data-service";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Plus,
  Edit2,
  Trash2,
  CheckCircle2,
  XCircle,
  Sparkles,
  ChevronRight,
  ChevronDown,
  Layers,
  Check,
  X,
  AlertCircle,
} from "lucide-react";

const PRESET_VARIANT_CATEGORIES = [
  { id: "Pilihan Nasi", name: "Pilihan Nasi", icon: "🍚", desc: "Nasi Putih, Nasi Daun Jeruk, Tanpa Nasi" },
  { id: "Pilihan Sambal", name: "Pilihan Sambal", icon: "🌶️", desc: "Sambal Bawang, Sambal Terasi, Sambal Hijau" },
  { id: "Level Pedas", name: "Level Pedas", icon: "🔥", desc: "Level 1 - Sedang, Level 2 - Pedas, Level 3 - Ekstra Pedas" },
  { id: "Pilihan Minuman Paket", name: "Pilihan Minuman Paket", icon: "🍹", desc: "Es Teh Segar, Es Jeruk Segar, Air Mineral" },
  { id: "Level Manis", name: "Level Manis", icon: "🍬", desc: "Gula Normal, Gula Sedikit, Tanpa Gula" },
  { id: "Level Es", name: "Level Es", icon: "🧊", desc: "Es Normal, Less Ice, Hangat" },
  { id: "Ekstra Topping", name: "Ekstra Topping", icon: "🍳", desc: "Tahu, Tempe, Terong" },
];

export default function VariantCategoryTab() {
  const [addOns, setAddOns] = useState<AddOn[]>([]);
  const [expandedCats, setExpandedCats] = useState<Record<string, boolean>>({
    "Pilihan Nasi": true,
    "Pilihan Sambal": true,
    "Level Pedas": true,
    "Pilihan Minuman Paket": true,
    "Level Manis": true,
    "Level Es": true,
    "Ekstra Topping": true,
  });

  // Modal / Form state for adding/editing a variant item
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [itemName, setItemName] = useState("");
  const [itemPrice, setItemPrice] = useState<number>(0);
  const [itemHpp, setItemHpp] = useState<number>(0);
  const [itemCategory, setItemCategory] = useState<string>("Pilihan Nasi");
  const [itemIsActive, setItemIsActive] = useState<boolean>(true);

  const loadData = () => {
    setAddOns(getStoredAddOns());
  };

  useEffect(() => {
    loadData();

    const unsubscribe = subscribePOSSync((type) => {
      if (type === "ADDONS_UPDATED") {
        loadData();
      }
    });

    return () => unsubscribe();
  }, []);

  const toggleExpand = (catId: string) => {
    setExpandedCats((prev) => ({ ...prev, [catId]: !prev[catId] }));
  };

  const handleOpenAddForm = (catId?: string) => {
    setEditingId(null);
    setItemName("");
    setItemPrice(0);
    setItemHpp(0);
    if (catId) setItemCategory(catId);
    setItemIsActive(true);
    setIsFormOpen(true);
  };

  const handleOpenEditForm = (addon: AddOn) => {
    setEditingId(addon.id);
    setItemName(addon.name);
    setItemPrice(addon.price || 0);
    setItemHpp(addon.hpp || 0);
    setItemCategory(normalizeCat(addon.category) || "Pilihan Nasi");
    setItemIsActive(addon.isActive);
    setIsFormOpen(true);
  };

  const normalizeCat = (c?: string | null): string => {
    if (!c) return "Semua";
    const clean = c.replace(/[^\w\s]/g, "").trim().toLowerCase();
    if (clean.includes("minuman") || clean.includes("paket")) return "Pilihan Minuman Paket";
    if (clean.includes("nasi") || clean.includes("karbo")) return "Pilihan Nasi";
    if (clean.includes("sambal")) return "Pilihan Sambal";
    if (clean.includes("pedas") || clean.includes("level pedas")) return "Level Pedas";
    if (clean.includes("manis") || clean.includes("gula") || clean.includes("sugar")) return "Level Manis";
    if (clean.includes("es") || clean.includes("suhu") || clean.includes("ice") || clean.includes("hangat")) return "Level Es";
    if (clean.includes("topping") || clean.includes("lauk")) return "Ekstra Topping";
    return c.trim();
  };

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemName.trim()) return;

    const payload: AddOn = {
      id: editingId || `addon-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      name: itemName.trim(),
      price: Number(itemPrice) || 0,
      hpp: Number(itemHpp) || 0,
      category: normalizeCat(itemCategory),
      isActive: itemIsActive,
    };

    await saveAddOnOptimistic(payload);
    loadData();
    setIsFormOpen(false);
  };

  const handleToggleStatus = async (addon: AddOn) => {
    const updated = { ...addon, isActive: !addon.isActive };
    await saveAddOnOptimistic(updated);
    loadData();
  };

  const handleDeleteItem = async (id: string) => {
    if (!confirm("Apakah Anda yakin ingin menghapus item varian ini?")) return;
    await deleteAddOnOptimistic(id);
    loadData();
  };

  // Extract all distinct categories from addOns plus preset categories
  const allCatIds = Array.from(
    new Set([
      ...PRESET_VARIANT_CATEGORIES.map((p) => p.id),
      ...addOns.map((a) => normalizeCat(a.category)),
    ])
  );

  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <div className="bg-card p-4 sm:p-5 rounded-2xl border border-border shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 font-bold text-sm">
              ⚙️
            </span>
            <h2 className="text-base sm:text-lg font-black tracking-tight text-foreground">
              Kategori Varian &amp; Opsi Add-On
            </h2>
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">
            Kelola grup varian (Nasi, Sambal, Level Pedas, Minuman, Level Manis, Level Es, Topping) yang terhubung ke menu utama.
          </p>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <Button
            type="button"
            onClick={() => handleOpenAddForm()}
            className="flex-1 sm:flex-initial h-10 px-4 text-xs font-extrabold gap-1.5 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground shadow-xs cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[3]" />
            <span>+ Tambah Item Varian</span>
          </Button>
        </div>
      </div>

      {/* Item Form Card (Add/Edit Inline) */}
      {isFormOpen && (
        <form
          onSubmit={handleSaveItem}
          className="bg-card p-4 sm:p-5 rounded-2xl border border-primary/40 ring-2 ring-primary/20 shadow-md space-y-4 animate-in fade-in slide-in-from-top-2 duration-200"
        >
          <div className="flex items-center justify-between border-b border-border pb-2">
            <h3 className="font-extrabold text-sm text-foreground flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-500" />
              <span>{editingId ? "Edit Item Varian" : "Tambah Item Varian Baru"}</span>
            </h3>
            <button
              type="button"
              onClick={() => setIsFormOpen(false)}
              className="text-xs font-bold text-muted-foreground hover:text-foreground cursor-pointer"
            >
              ✕ Batal
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 text-xs">
            {/* Name */}
            <div className="space-y-1 sm:col-span-2">
              <label className="font-bold text-foreground block">
                Nama Varian <span className="text-destructive">*</span>
              </label>
              <Input
                type="text"
                placeholder="Contoh: Nasi Daun Jeruk / Sambal Bawang"
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
                className="h-10 text-xs font-bold bg-background rounded-xl"
                required
              />
            </div>

            {/* Category */}
            <div className="space-y-1 sm:col-span-2">
              <label className="font-bold text-foreground block">
                Kategori Varian Group <span className="text-destructive">*</span>
              </label>
              <select
                value={itemCategory}
                onChange={(e) => setItemCategory(e.target.value)}
                className="w-full h-10 px-3 text-xs font-bold bg-background border border-input rounded-xl text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 cursor-pointer"
              >
                {allCatIds.map((catId) => (
                  <option key={catId} value={catId}>
                    {catId}
                  </option>
                ))}
              </select>
            </div>

            {/* Extra Price */}
            <div className="space-y-1">
              <label className="font-bold text-foreground block">Harga Tambahan (Rp)</label>
              <Input
                type="number"
                placeholder="0"
                value={itemPrice || ""}
                onChange={(e) => setItemPrice(Number(e.target.value))}
                className="h-10 text-xs font-mono font-bold bg-background rounded-xl"
                min={0}
              />
              <span className="text-[10px] text-muted-foreground">0 = Gratis / Termasuk</span>
            </div>

            {/* HPP Modal */}
            <div className="space-y-1">
              <label className="font-bold text-foreground block">HPP Modal (Rp)</label>
              <Input
                type="number"
                placeholder="0"
                value={itemHpp || ""}
                onChange={(e) => setItemHpp(Number(e.target.value))}
                className="h-10 text-xs font-mono font-bold bg-background rounded-xl"
                min={0}
              />
            </div>

            {/* Active Status */}
            <div className="space-y-1 sm:col-span-2 flex items-end">
              <label className="flex items-center gap-2.5 p-2.5 rounded-xl bg-muted/40 border border-border cursor-pointer w-full">
                <input
                  type="checkbox"
                  checked={itemIsActive}
                  onChange={(e) => setItemIsActive(e.target.checked)}
                  className="w-4 h-4 rounded text-primary accent-primary cursor-pointer"
                />
                <span className="font-bold text-foreground text-xs">
                  Status Aktif (Bisa Dipilih Pembeli)
                </span>
              </label>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsFormOpen(false)}
              className="h-9 px-4 text-xs font-bold rounded-xl cursor-pointer"
            >
              Batal
            </Button>
            <Button
              type="submit"
              size="sm"
              className="h-9 px-6 text-xs font-extrabold rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground shadow-xs cursor-pointer"
            >
              Simpan Item Varian ✨
            </Button>
          </div>
        </form>
      )}

      {/* Structured Category Cards Accordion List (GrabMerchant style) */}
      <div className="space-y-3">
        {allCatIds.map((catId) => {
          const cleanCatId = catId.replace(/[^\w\s]/g, "").trim().toLowerCase();
          const itemsInCat = addOns.filter(
            (a) => (a.category || "Varian Lainnya").replace(/[^\w\s]/g, "").trim().toLowerCase() === cleanCatId
          );
          const activeCount = itemsInCat.filter((a) => a.isActive).length;
          const isExpanded = expandedCats[catId] ?? true;

          const presetInfo = PRESET_VARIANT_CATEGORIES.find((p) => p.id === catId);
          const displayIcon = presetInfo ? presetInfo.icon : "⚙️";
          const displayDesc = presetInfo ? presetInfo.desc : "";

          return (
            <div
              key={catId}
              className="bg-card rounded-2xl border border-border shadow-xs overflow-hidden transition-all duration-200"
            >
              {/* Category Card Header Bar */}
              <div
                onClick={() => toggleExpand(catId)}
                className="p-3.5 sm:p-4 bg-muted/40 hover:bg-muted/70 flex items-center justify-between cursor-pointer border-b border-border/60 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center text-lg shrink-0 border border-primary/20">
                    {displayIcon}
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-extrabold text-xs sm:text-sm text-foreground flex items-center gap-2 truncate">
                      <span>{catId}</span>
                    </h3>
                    <p className="text-[11px] text-muted-foreground truncate font-medium">
                      {itemsInCat.map((i) => i.name).join(", ") || displayDesc || "Belum ada item varian."}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <Badge
                    variant="secondary"
                    className="font-mono font-bold text-xs px-2.5 py-0.5 bg-background border border-border"
                  >
                    {activeCount}/{itemsInCat.length} Opsi
                  </Badge>

                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleOpenAddForm(catId);
                    }}
                    className="h-8 px-2 text-xs font-bold gap-1 rounded-xl bg-primary/10 text-primary hover:bg-primary/20 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Tambah Item</span>
                  </Button>

                  <div className="text-muted-foreground">
                    {isExpanded ? (
                      <ChevronDown className="w-5 h-5" />
                    ) : (
                      <ChevronRight className="w-5 h-5" />
                    )}
                  </div>
                </div>
              </div>

              {/* Items List Inside Category Accordion */}
              {isExpanded && (
                <div className="p-3 sm:p-4 bg-card">
                  {itemsInCat.length === 0 ? (
                    <div className="py-6 text-center text-muted-foreground text-xs font-medium border border-dashed border-border rounded-xl">
                      Belum ada item varian di grup {catId}.
                      <button
                        type="button"
                        onClick={() => handleOpenAddForm(catId)}
                        className="text-primary font-bold ml-1.5 underline cursor-pointer"
                      >
                        + Tambah sekarang
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                      {itemsInCat.map((item) => (
                        <div
                          key={item.id}
                          className={`p-3 rounded-xl border transition-all flex items-center justify-between text-left ${
                            item.isActive
                              ? "bg-background border-border hover:border-primary/40"
                              : "bg-muted/30 border-border/50 opacity-60"
                          }`}
                        >
                          <div className="min-w-0 pr-2">
                            <span className="font-bold text-xs text-foreground block truncate">
                              {item.name}
                            </span>
                            <span className="text-[11px] font-mono font-extrabold text-primary block">
                              {item.price > 0
                                ? `+Rp ${item.price.toLocaleString("id-ID")}`
                                : "Gratis / Termasuk"}
                            </span>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            {/* Toggle Active Status Switch Button */}
                            <button
                              type="button"
                              onClick={() => handleToggleStatus(item)}
                              className={`px-2 py-1 rounded-lg text-[10px] font-black transition-all cursor-pointer ${
                                item.isActive
                                  ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30"
                                  : "bg-muted text-muted-foreground border border-border"
                              }`}
                              title={item.isActive ? "Klik untuk menonaktifkan stok" : "Klik untuk mengaktifkan stok"}
                            >
                              {item.isActive ? "AKTIF" : "HABIS"}
                            </button>

                            <button
                              type="button"
                              onClick={() => handleOpenEditForm(item)}
                              className="p-1 text-muted-foreground hover:text-primary rounded-md cursor-pointer"
                              title="Edit item varian"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>

                            <button
                              type="button"
                              onClick={() => handleDeleteItem(item.id)}
                              className="p-1 text-muted-foreground hover:text-destructive rounded-md cursor-pointer"
                              title="Hapus item varian"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
