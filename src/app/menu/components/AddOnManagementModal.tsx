"use client";

import { useState, useEffect } from "react";
import { AddOn } from "@/types";
import {
  fetchAddOnsFromDB,
  getStoredAddOns,
  saveAddOnOptimistic,
  deleteAddOnOptimistic,
  subscribePOSSync,
} from "@/lib/data-service";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Plus,
  Trash2,
  Edit3,
  Sparkles,
  Check,
  Tag,
  Flame,
  Wand2,
  Power,
  X,
} from "lucide-react";
import { toast } from "sonner";

interface AddOnManagementModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const CATEGORY_PRESETS = [
  "Semua",
  "Pilihan Nasi",
  "Pilihan Sambal",
  "Level Pedas",
  "Pilihan Minuman Paket",
  "Level Manis",
  "Level Es",
  "Ekstra Topping",
];

const SAMBAL_AND_DRINK_DEFAULTS = [
  { name: "Es Teh Segar (Paket)", price: 0, hpp: 500, category: "Pilihan Minuman Paket" },
  { name: "Es Jeruk Segar (Paket)", price: 0, hpp: 1000, category: "Pilihan Minuman Paket" },
  { name: "Air Mineral (Paket)", price: 0, hpp: 1000, category: "Pilihan Minuman Paket" },
  { name: "Nasi Putih", price: 0, hpp: 1500, category: "Pilihan Nasi" },
  { name: "Nasi Daun Jeruk", price: 2000, hpp: 2000, category: "Pilihan Nasi" },
  { name: "Tanpa Nasi", price: 0, hpp: 0, category: "Pilihan Nasi" },
  { name: "Sambal Bawang", price: 0, hpp: 500, category: "Pilihan Sambal" },
  { name: "Sambal Terasi", price: 0, hpp: 500, category: "Pilihan Sambal" },
  { name: "Sambal Hijau", price: 0, hpp: 500, category: "Pilihan Sambal" },
  { name: "Level 1 - Sedang", price: 0, hpp: 0, category: "Level Pedas" },
  { name: "Level 2 - Pedas", price: 0, hpp: 0, category: "Level Pedas" },
  { name: "Level 3 - Ekstra Pedas", price: 1000, hpp: 0, category: "Level Pedas" },
  { name: "Tahu", price: 2500, hpp: 1000, category: "Ekstra Topping" },
  { name: "Tempe", price: 2500, hpp: 1000, category: "Ekstra Topping" },
  { name: "Terong", price: 3000, hpp: 1000, category: "Ekstra Topping" },
  { name: "Es Normal", price: 0, hpp: 0, category: "Level Es" },
  { name: "Es Sedikit", price: 0, hpp: 0, category: "Level Es" },
  { name: "Tanpa Es", price: 0, hpp: 0, category: "Level Es" },
  { name: "Hangat", price: 0, hpp: 0, category: "Level Es" },
  { name: "Gula Normal", price: 0, hpp: 0, category: "Level Manis" },
  { name: "Gula Sedikit", price: 0, hpp: 0, category: "Level Manis" },
  { name: "Tanpa Gula", price: 0, hpp: 0, category: "Level Manis" },
];

export default function AddOnManagementModal({
  isOpen,
  onClose,
}: AddOnManagementModalProps) {
  const [addOns, setAddOns] = useState<AddOn[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);

  const [name, setName] = useState("");
  const [price, setPrice] = useState<number | "">(0);
  const [hpp, setHpp] = useState<number | "">(0);
  const [category, setCategory] = useState("Pilihan Nasi");
  const [isCustomCategory, setIsCustomCategory] = useState(false);
  const [customCategoryInput, setCustomCategoryInput] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [selectedFilterCategory, setSelectedFilterCategory] = useState("Semua");
  const [isGeneratingSambal, setIsGeneratingSambal] = useState(false);

  const loadData = () => {
    fetchAddOnsFromDB().then((data) => setAddOns(data));
  };

  useEffect(() => {
    let rafId = 0;
    if (isOpen) {
      rafId = requestAnimationFrame(() => {
        setAddOns(getStoredAddOns());
        loadData();
      });
    }

    const unsubscribe = subscribePOSSync((type) => {
      if (type === "ADDONS_UPDATED") {
        setAddOns(getStoredAddOns());
        loadData();
      }
    });

    return () => {
      cancelAnimationFrame(rafId);
      unsubscribe();
    };
  }, [isOpen]);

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

  const resetForm = () => {
    setEditingId(null);
    setName("");
    setPrice(0);
    setHpp(0);
    setCategory("Pilihan Minuman Paket");
    setIsCustomCategory(false);
    setCustomCategoryInput("");
    setIsActive(true);
    setIsFormOpen(false);
  };

  const handleEdit = (addon: AddOn) => {
    setEditingId(addon.id);
    setName(addon.name);
    setPrice(addon.price);
    setHpp(addon.hpp);
    const catVal = normalizeCat(addon.category);
    if (CATEGORY_PRESETS.includes(catVal)) {
      setCategory(catVal);
      setIsCustomCategory(false);
    } else {
      setCategory(catVal);
      setIsCustomCategory(true);
      setCustomCategoryInput(catVal);
    }
    setIsActive(addon.isActive);
    setIsFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const finalCat = normalizeCat(
      isCustomCategory ? customCategoryInput.trim() || "Semua" : category
    );

    const payload: AddOn = {
      id:
        editingId ||
        `addon-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
      name: name.trim(),
      price: Number(price) || 0,
      hpp: Number(hpp) || 0,
      category: finalCat,
      isActive,
    };

    await saveAddOnOptimistic(payload);
    setAddOns(getStoredAddOns());
    toast.success(`Varian "${payload.name}" disimpan`);
    resetForm();
  };

  const handleToggleStatus = async (addon: AddOn) => {
    const updatedAddon = { ...addon, isActive: !addon.isActive };
    await saveAddOnOptimistic(updatedAddon);
    setAddOns(getStoredAddOns());
    toast.info(
      updatedAddon.isActive
        ? `"${addon.name}" aktif`
        : `"${addon.name}" ditandai habis`
    );
  };

  const handleDelete = (addon: AddOn) => {
    toast(`Hapus varian "${addon.name}"?`, {
      action: {
        label: "Hapus",
        onClick: async () => {
          await deleteAddOnOptimistic(addon.id);
          setAddOns(getStoredAddOns());
          if (editingId === addon.id) resetForm();
          toast.success(`Varian "${addon.name}" dihapus`);
        },
      },
    });
  };

  const handleAutoCreateSambals = async () => {
    setIsGeneratingSambal(true);
    try {
      let created = 0;
      for (const preset of SAMBAL_AND_DRINK_DEFAULTS) {
        const exists = addOns.some(
          (a) =>
            a.name.toLowerCase().trim() === preset.name.toLowerCase().trim()
        );
        if (!exists) {
          const itemPayload: AddOn = {
            id: `addon-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
            name: preset.name,
            price: preset.price,
            hpp: preset.hpp,
            category: preset.category,
            isActive: true,
          };
          await saveAddOnOptimistic(itemPayload);
          created++;
        }
      }
      setAddOns(getStoredAddOns());
      toast.success(
        created > 0
          ? `${created} preset varian berhasil ditambahkan`
          : "Seluruh preset standar sudah tersedia"
      );
    } catch (e) {
      console.error("Auto create preset add-ons error:", e);
      toast.error("Gagal membuat preset varian");
    } finally {
      setIsGeneratingSambal(false);
    }
  };

  const filteredAddOns = addOns.filter((a) => {
    if (selectedFilterCategory === "Semua") return true;
    return normalizeCat(a.category) === normalizeCat(selectedFilterCategory);
  });

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="w-[96vw] sm:w-[94vw] md:max-w-4xl lg:max-w-5xl max-h-[90vh] p-0 overflow-hidden bg-surface-card border border-border-warm shadow-ambient-lg rounded-3xl flex flex-col"
      >
        {/* Header */}
        <div className="bg-[#181412] px-5 py-4 text-white flex items-center justify-between shrink-0 border-b border-[#2A2420]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-brand-500 text-white flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" strokeWidth={1.85} />
            </div>
            <div>
              <DialogTitle className="font-heading text-base font-bold text-white">
                Kelola Add-On &amp; Varian Produk
              </DialogTitle>
              <p className="text-xs text-[#B6ADA5]">
                Atur pilihan nasi, sambal, level pedas, minuman paket &amp; ekstra topping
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

        {/* Filter & Actions */}
        <div className="px-5 py-3.5 border-b border-border-warm bg-surface-card flex flex-wrap items-center justify-between gap-2.5 shrink-0">
          <div className="flex items-center gap-1.5 overflow-x-auto max-w-full no-scrollbar">
            {CATEGORY_PRESETS.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedFilterCategory(cat)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                  selectedFilterCategory === cat
                    ? "bg-[#181412] text-white dark:bg-brand-500 shadow-xs"
                    : "bg-surface-muted text-ink-secondary hover:text-ink-primary"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 shrink-0 ml-auto">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isGeneratingSambal}
              onClick={handleAutoCreateSambals}
              className="h-8.5 px-3 text-xs font-semibold gap-1.5 cursor-pointer rounded-xl border-border-warm bg-surface-muted text-ink-primary hover:bg-surface-subtle"
            >
              <Wand2 className="w-3.5 h-3.5 text-gold-500" strokeWidth={1.85} />
              <span>{isGeneratingSambal ? "Membuat..." : "Auto Preset"}</span>
            </Button>

            {!isFormOpen && (
              <Button
                type="button"
                size="sm"
                onClick={() => setIsFormOpen(true)}
                className="h-8.5 px-3.5 text-xs font-bold gap-1.5 cursor-pointer rounded-xl bg-brand-500 hover:bg-brand-600 text-white"
              >
                <Plus className="w-3.5 h-3.5" strokeWidth={2.2} />
                <span>Tambah Varian</span>
              </Button>
            )}
          </div>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1 bg-surface-canvas/40">
          {isFormOpen && (
            <form
              onSubmit={handleSave}
              className="p-4 sm:p-5 rounded-2xl bg-surface-card border border-brand-300 shadow-ambient space-y-4"
            >
              <div className="flex items-center justify-between border-b border-border-warm pb-2.5">
                <h4 className="font-heading font-bold text-sm text-ink-primary flex items-center gap-2">
                  <Tag className="w-4 h-4 text-brand-500" strokeWidth={1.85} />
                  <span>
                    {editingId ? "Edit Varian Add-On" : "Tambah Varian Baru"}
                  </span>
                </h4>
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-ink-muted hover:text-ink-primary p-1 rounded-lg cursor-pointer"
                >
                  <X className="w-4 h-4" strokeWidth={2} />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                <div className="sm:col-span-2 space-y-1">
                  <label className="font-semibold text-ink-primary">
                    Nama Varian
                  </label>
                  <Input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Contoh: Es Jeruk Peras Segar (Paket)"
                    className="h-9.5 text-xs font-medium bg-surface-canvas border-border-warm rounded-xl w-full"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-ink-primary">
                    Harga Tambahan (Rp)
                  </label>
                  <Input
                    type="number"
                    min={0}
                    value={price}
                    onChange={(e) =>
                      setPrice(
                        e.target.value === "" ? "" : Number(e.target.value)
                      )
                    }
                    className="h-9.5 text-xs font-semibold tabular-nums bg-surface-canvas border-border-warm rounded-xl w-full"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-ink-primary">
                    HPP / Modal (Rp)
                  </label>
                  <Input
                    type="number"
                    min={0}
                    value={hpp}
                    onChange={(e) =>
                      setHpp(
                        e.target.value === "" ? "" : Number(e.target.value)
                      )
                    }
                    className="h-9.5 text-xs tabular-nums bg-surface-canvas border-border-warm rounded-xl w-full"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="space-y-1">
                  <label className="font-semibold text-ink-primary">
                    Grup Add-On
                  </label>
                  <Select
                    value={isCustomCategory ? "CUSTOM" : category}
                    onValueChange={(val) => {
                      if (val === "CUSTOM") {
                        setIsCustomCategory(true);
                      } else {
                        setIsCustomCategory(false);
                        setCategory(val);
                      }
                    }}
                  >
                    <SelectTrigger className="h-9.5 text-xs font-medium bg-surface-canvas border-border-warm rounded-xl w-full">
                      <SelectValue placeholder="Pilih Grup" />
                    </SelectTrigger>
                    <SelectContent>
                      {CATEGORY_PRESETS.map((cat) => (
                        <SelectItem key={cat} value={cat} className="text-xs">
                          {cat}
                        </SelectItem>
                      ))}
                      <SelectItem
                        value="CUSTOM"
                        className="text-xs font-semibold text-brand-600"
                      >
                        + Buat Grup Kustom...
                      </SelectItem>
                    </SelectContent>
                  </Select>

                  {isCustomCategory && (
                    <Input
                      type="text"
                      value={customCategoryInput}
                      onChange={(e) => setCustomCategoryInput(e.target.value)}
                      placeholder="Masukkan nama grup..."
                      className="h-9 text-xs mt-1.5 bg-surface-canvas border-border-warm rounded-xl w-full"
                    />
                  )}
                </div>

                <div className="flex items-end">
                  <label className="flex items-center gap-2.5 px-3 h-9.5 rounded-xl bg-surface-muted/70 border border-border-warm cursor-pointer w-full">
                    <input
                      type="checkbox"
                      checked={isActive}
                      onChange={(e) => setIsActive(e.target.checked)}
                      className="w-4 h-4 rounded accent-brand-500 cursor-pointer"
                    />
                    <span className="text-xs font-semibold text-ink-primary">
                      {isActive
                        ? "Status: Aktif (Tersedia)"
                        : "Status: Nonaktif (Habis)"}
                    </span>
                  </label>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-border-warm">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={resetForm}
                  className="h-9 px-4 text-xs font-semibold rounded-xl border-border-warm cursor-pointer"
                >
                  Batal
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  className="h-9 px-5 text-xs font-bold gap-1.5 rounded-xl bg-brand-500 hover:bg-brand-600 text-white cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" strokeWidth={2.5} />
                  <span>{editingId ? "Update Varian" : "Simpan Varian"}</span>
                </Button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredAddOns.length === 0 ? (
              <div className="col-span-full py-12 text-center text-ink-muted bg-surface-card rounded-2xl border border-dashed border-border-warm p-6">
                <Flame
                  className="w-7 h-7 mx-auto mb-2 opacity-50"
                  strokeWidth={1.7}
                />
                <p className="text-xs font-semibold text-ink-primary">
                  Belum ada varian dalam grup ini
                </p>
                <p className="text-[11px] mt-1">
                  Klik &quot;Tambah Varian&quot; atau &quot;Auto Preset&quot; di
                  atas.
                </p>
              </div>
            ) : (
              filteredAddOns.map((addon) => (
                <div
                  key={addon.id}
                  className={`p-4 rounded-2xl border transition-all flex flex-col justify-between gap-3 ${
                    addon.isActive
                      ? "bg-surface-card border-border-warm hover:border-brand-300 shadow-soft-card"
                      : "bg-surface-muted/40 border-border-warm/60 opacity-65"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="inline-block text-[10px] px-2 py-0.5 rounded-md font-semibold mb-1.5 bg-surface-muted text-ink-secondary">
                        {normalizeCat(addon.category)}
                      </span>
                      <h4 className="font-heading font-bold text-sm text-ink-primary leading-tight">
                        {addon.name}
                      </h4>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleToggleStatus(addon)}
                      className={`px-2.5 py-1 rounded-full text-[10.5px] font-semibold inline-flex items-center gap-1 border cursor-pointer shrink-0 ${
                        addon.isActive
                          ? "bg-forest-50 text-forest-600 border-forest-200 dark:bg-forest-700/20 dark:text-forest-200"
                          : "bg-rose-50 text-rose-600 border-rose-200"
                      }`}
                    >
                      <Power className="w-3 h-3" strokeWidth={2} />
                      <span>{addon.isActive ? "Aktif" : "Habis"}</span>
                    </button>
                  </div>

                  <div className="pt-2.5 border-t border-border-warm flex items-center justify-between">
                    <div>
                      <span className="text-[10px] text-ink-muted block">
                        Harga Tambahan
                      </span>
                      <span className="text-xs font-bold tabular-nums text-brand-600 dark:text-brand-400">
                        {addon.price > 0
                          ? `+Rp ${addon.price.toLocaleString("id-ID")}`
                          : "Gratis"}
                      </span>
                    </div>

                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => handleEdit(addon)}
                        className="w-8 h-8 rounded-xl text-ink-muted hover:text-ink-primary hover:bg-surface-muted cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" strokeWidth={1.85} />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => handleDelete(addon)}
                        className="w-8 h-8 rounded-xl text-ink-muted hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" strokeWidth={1.85} />
                      </Button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
