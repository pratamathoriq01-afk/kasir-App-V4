"use client";

import React, { useState, useEffect } from "react";
import { AddOn } from "@/types";
import {
  getStoredAddOns,
  saveAddOnOptimistic,
  deleteAddOnOptimistic,
  subscribePOSSync,
} from "@/lib/data-service";
import { getCategoryIcon } from "@/lib/category-icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Plus,
  Edit2,
  Trash2,
  Sparkles,
  ChevronRight,
  ChevronDown,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { toast } from "sonner";

const PRESET_VARIANT_CATEGORIES = [
  {
    id: "Pilihan Nasi",
    name: "Pilihan Nasi",
    desc: "Nasi Putih, Nasi Daun Jeruk, Tanpa Nasi",
  },
  {
    id: "Pilihan Sambal",
    name: "Pilihan Sambal",
    desc: "Sambal Bawang, Sambal Terasi, Sambal Hijau",
  },
  {
    id: "Level Pedas",
    name: "Level Pedas",
    desc: "Level 1 - Sedang, Level 2 - Pedas, Level 3 - Ekstra Pedas",
  },
  {
    id: "Pilihan Minuman Paket",
    name: "Pilihan Minuman Paket",
    desc: "Es Teh Segar, Es Jeruk Segar, Air Mineral",
  },
  {
    id: "Level Manis",
    name: "Level Manis",
    desc: "Gula Normal, Gula Sedikit, Tanpa Gula",
  },
  {
    id: "Level Es",
    name: "Level Es",
    desc: "Es Normal, Less Ice, Hangat",
  },
  {
    id: "Ekstra Topping",
    name: "Ekstra Topping",
    desc: "Tahu, Tempe, Terong, Telur",
  },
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
    const id = requestAnimationFrame(() => loadData());
    const unsubscribe = subscribePOSSync((type) => {
      if (type === "ADDONS_UPDATED") {
        loadData();
      }
    });
    return () => {
      cancelAnimationFrame(id);
      unsubscribe();
    };
  }, []);

  const toggleExpand = (catId: string) => {
    setExpandedCats((prev) => ({ ...prev, [catId]: !prev[catId] }));
  };

  const normalizeCat = (c?: string | null): string => {
    if (!c) return "Semua";
    const clean = c.replace(/[^\w\s]/g, "").trim().toLowerCase();
    if (clean.includes("minuman") || clean.includes("paket"))
      return "Pilihan Minuman Paket";
    if (clean.includes("nasi") || clean.includes("karbo"))
      return "Pilihan Nasi";
    if (clean.includes("sambal")) return "Pilihan Sambal";
    if (clean.includes("pedas") || clean.includes("level pedas"))
      return "Level Pedas";
    if (
      clean.includes("manis") ||
      clean.includes("gula") ||
      clean.includes("sugar")
    )
      return "Level Manis";
    if (
      clean.includes("es") ||
      clean.includes("suhu") ||
      clean.includes("ice") ||
      clean.includes("hangat")
    )
      return "Level Es";
    if (clean.includes("topping") || clean.includes("lauk"))
      return "Ekstra Topping";
    return c.trim();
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

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemName.trim()) return;

    const payload: AddOn = {
      id:
        editingId ||
        `addon-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      name: itemName.trim(),
      price: Number(itemPrice) || 0,
      hpp: Number(itemHpp) || 0,
      category: normalizeCat(itemCategory),
      isActive: itemIsActive,
    };

    await saveAddOnOptimistic(payload);
    loadData();
    setIsFormOpen(false);
    toast.success(`Varian "${payload.name}" disimpan`);
  };

  const handleToggleStatus = async (addon: AddOn) => {
    const updated = { ...addon, isActive: !addon.isActive };
    await saveAddOnOptimistic(updated);
    loadData();
    toast.info(
      updated.isActive
        ? `Varian "${addon.name}" aktif`
        : `Varian "${addon.name}" dinonaktifkan`
    );
  };

  const handleDeleteItem = (addon: AddOn) => {
    toast(`Hapus varian "${addon.name}"?`, {
      action: {
        label: "Hapus",
        onClick: async () => {
          await deleteAddOnOptimistic(addon.id);
          loadData();
          toast.success(`Varian "${addon.name}" dihapus`);
        },
      },
    });
  };

  const allCatIds = Array.from(
    new Set([
      ...PRESET_VARIANT_CATEGORIES.map((p) => p.id),
      ...addOns.map((a) => normalizeCat(a.category)),
    ])
  );

  return (
    <div className="space-y-4">
      {/* Header Card */}
      <div className="bg-surface-card p-4 sm:p-5 rounded-2xl border border-border-warm shadow-soft-card flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-brand-50 dark:bg-brand-500/15 text-brand-500 flex items-center justify-center shrink-0">
            <SlidersHorizontal className="w-5 h-5" strokeWidth={1.85} />
          </div>
          <div>
            <h2 className="font-heading text-base font-bold text-ink-primary">
              Grup Varian &amp; Opsi Add-On
            </h2>
            <p className="text-xs text-ink-muted mt-0.5">
              Kelola opsi nasi, sambal, level pedas, gula, es, dan topping yang
              tersinkronisasi ke Kasir POS &amp; Menu Digital.
            </p>
          </div>
        </div>

        <Button
          type="button"
          onClick={() => handleOpenAddForm()}
          className="h-9.5 px-4 text-xs font-bold gap-1.5 rounded-xl bg-brand-500 hover:bg-brand-600 text-white cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" strokeWidth={2.2} />
          <span>Tambah Varian</span>
        </Button>
      </div>

      {/* Inline Form */}
      {isFormOpen && (
        <form
          onSubmit={handleSaveItem}
          className="bg-surface-card p-5 rounded-2xl border border-brand-300 shadow-ambient space-y-4"
        >
          <div className="flex items-center justify-between border-b border-border-warm pb-3">
            <h3 className="font-heading font-bold text-sm text-ink-primary flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-brand-500" strokeWidth={1.85} />
              <span>
                {editingId ? "Edit Item Varian" : "Tambah Item Varian Baru"}
              </span>
            </h3>
            <button
              type="button"
              onClick={() => setIsFormOpen(false)}
              className="p-1 text-ink-muted hover:text-ink-primary rounded-lg cursor-pointer"
            >
              <X className="w-4 h-4" strokeWidth={2} />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3.5 text-xs">
            <div className="space-y-1 sm:col-span-2">
              <label className="font-semibold text-ink-secondary block">
                Nama Varian <span className="text-rose-600">*</span>
              </label>
              <Input
                type="text"
                placeholder="Contoh: Nasi Daun Jeruk / Sambal Bawang"
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
                className="h-9.5 text-xs font-medium bg-surface-canvas border-border-warm rounded-xl"
                required
              />
            </div>

            <div className="space-y-1 sm:col-span-2">
              <label className="font-semibold text-ink-secondary block">
                Grup Varian <span className="text-rose-600">*</span>
              </label>
              <select
                value={itemCategory}
                onChange={(e) => setItemCategory(e.target.value)}
                className="w-full h-9.5 px-3 text-xs font-medium bg-surface-canvas border border-border-warm rounded-xl text-ink-primary outline-none cursor-pointer"
              >
                {allCatIds.map((catId) => (
                  <option key={catId} value={catId}>
                    {catId}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-ink-secondary block">
                Harga Tambahan (Rp)
              </label>
              <Input
                type="number"
                placeholder="0"
                value={itemPrice || ""}
                onChange={(e) => setItemPrice(Number(e.target.value))}
                className="h-9.5 text-xs font-semibold tabular-nums bg-surface-canvas border-border-warm rounded-xl"
                min={0}
              />
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-ink-secondary block">
                HPP Modal (Rp)
              </label>
              <Input
                type="number"
                placeholder="0"
                value={itemHpp || ""}
                onChange={(e) => setItemHpp(Number(e.target.value))}
                className="h-9.5 text-xs font-semibold tabular-nums bg-surface-canvas border-border-warm rounded-xl"
                min={0}
              />
            </div>

            <div className="space-y-1 sm:col-span-2 flex items-end">
              <label className="flex items-center gap-2.5 px-3 h-9.5 rounded-xl bg-surface-muted/70 border border-border-warm cursor-pointer w-full">
                <input
                  type="checkbox"
                  checked={itemIsActive}
                  onChange={(e) => setItemIsActive(e.target.checked)}
                  className="w-4 h-4 rounded accent-brand-500 cursor-pointer"
                />
                <span className="font-medium text-ink-primary text-xs">
                  Status Aktif (tampil di pilihan pembeli)
                </span>
              </label>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-border-warm">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsFormOpen(false)}
              className="h-9 px-4 text-xs font-semibold rounded-xl border-border-warm cursor-pointer"
            >
              Batal
            </Button>
            <Button
              type="submit"
              size="sm"
              className="h-9 px-5 text-xs font-bold rounded-xl bg-brand-500 hover:bg-brand-600 text-white cursor-pointer"
            >
              Simpan Varian
            </Button>
          </div>
        </form>
      )}

      {/* Accordion List */}
      <div className="space-y-3">
        {allCatIds.map((catId) => {
          const cleanCatId = catId.replace(/[^\w\s]/g, "").trim().toLowerCase();
          const itemsInCat = addOns.filter(
            (a) =>
              (a.category || "Varian Lainnya")
                .replace(/[^\w\s]/g, "")
                .trim()
                .toLowerCase() === cleanCatId
          );
          const activeCount = itemsInCat.filter((a) => a.isActive).length;
          const isExpanded = expandedCats[catId] ?? true;

          const presetInfo = PRESET_VARIANT_CATEGORIES.find(
            (p) => p.id === catId
          );
          const Icon = getCategoryIcon(catId);
          const displayDesc = presetInfo ? presetInfo.desc : "";

          return (
            <div
              key={catId}
              className="bg-surface-card rounded-2xl border border-border-warm shadow-soft-card overflow-hidden"
            >
              <div
                onClick={() => toggleExpand(catId)}
                className="px-4 py-3.5 bg-surface-canvas/60 hover:bg-surface-muted/70 flex items-center justify-between cursor-pointer border-b border-border-warm/70 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-brand-50 dark:bg-brand-500/15 text-brand-500 flex items-center justify-center shrink-0">
                    <Icon className="w-4.5 h-4.5" strokeWidth={1.85} />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-heading font-bold text-sm text-ink-primary truncate">
                      {catId}
                    </h3>
                    <p className="text-[11px] text-ink-muted truncate">
                      {itemsInCat.map((i) => i.name).join(", ") ||
                        displayDesc ||
                        "Belum ada item varian."}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-surface-card border border-border-warm text-ink-secondary tabular-nums">
                    {activeCount}/{itemsInCat.length} Opsi
                  </span>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleOpenAddForm(catId);
                    }}
                    className="h-8 px-2.5 text-xs font-semibold inline-flex items-center gap-1 rounded-xl bg-brand-50 text-brand-600 hover:bg-brand-500 hover:text-white border border-brand-200/70 transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" strokeWidth={2.2} />
                    <span className="hidden sm:inline">Tambah</span>
                  </button>

                  <div className="text-ink-muted">
                    {isExpanded ? (
                      <ChevronDown className="w-4 h-4" strokeWidth={2} />
                    ) : (
                      <ChevronRight className="w-4 h-4" strokeWidth={2} />
                    )}
                  </div>
                </div>
              </div>

              {isExpanded && (
                <div className="p-4">
                  {itemsInCat.length === 0 ? (
                    <div className="py-6 text-center text-ink-muted text-xs border border-dashed border-border-warm rounded-xl">
                      Belum ada item di grup {catId}.
                      <button
                        type="button"
                        onClick={() => handleOpenAddForm(catId)}
                        className="text-brand-600 font-semibold ml-1.5 hover:underline cursor-pointer"
                      >
                        Tambah sekarang
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {itemsInCat.map((item) => (
                        <div
                          key={item.id}
                          className={`p-3 rounded-xl border transition-all flex items-center justify-between gap-2 ${
                            item.isActive
                              ? "bg-surface-canvas/50 border-border-warm hover:border-brand-300"
                              : "bg-surface-muted/40 border-border-warm/60 opacity-65"
                          }`}
                        >
                          <div className="min-w-0">
                            <span className="font-semibold text-xs text-ink-primary block truncate">
                              {item.name}
                            </span>
                            <span className="text-[11px] font-semibold tabular-nums text-brand-600 dark:text-brand-400 block">
                              {item.price > 0
                                ? `+Rp ${item.price.toLocaleString("id-ID")}`
                                : "Gratis / Termasuk"}
                            </span>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleToggleStatus(item)}
                              className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border cursor-pointer ${
                                item.isActive
                                  ? "bg-forest-50 text-forest-600 border-forest-200 dark:bg-forest-700/20 dark:text-forest-200"
                                  : "bg-surface-muted text-ink-muted border-border-warm"
                              }`}
                            >
                              {item.isActive ? "Aktif" : "Habis"}
                            </button>

                            <button
                              type="button"
                              onClick={() => handleOpenEditForm(item)}
                              className="p-1.5 text-ink-muted hover:text-ink-primary rounded-lg cursor-pointer"
                              title="Edit varian"
                            >
                              <Edit2 className="w-3.5 h-3.5" strokeWidth={1.85} />
                            </button>

                            <button
                              type="button"
                              onClick={() => handleDeleteItem(item)}
                              className="p-1.5 text-ink-muted hover:text-rose-600 rounded-lg cursor-pointer"
                              title="Hapus varian"
                            >
                              <Trash2 className="w-3.5 h-3.5" strokeWidth={1.85} />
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
