"use client";

import { useState, useEffect, useRef } from "react";
import { MenuItem } from "@/types";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import {
  Save,
  Upload,
  ImageIcon,
  Sparkles,
  Check,
  Calculator,
  X,
  AlertCircle,
} from "lucide-react";
import {
  getStoredCategories,
  addNewCategoryOptimistic,
} from "@/lib/data-service";
import { getCategoryIcon } from "@/lib/category-icons";

interface MenuFormModalProps {
  isOpen: boolean;
  itemToEdit: MenuItem | null;
  onClose: () => void;
  onSave: (item: MenuItem) => void;
}

const ADDON_TOGGLE_GROUPS = [
  {
    id: "Pilihan Nasi",
    label: "Pilihan Nasi",
    desc: "Nasi Putih, Nasi Daun Jeruk, Tanpa Nasi",
  },
  {
    id: "Pilihan Sambal",
    label: "Pilihan Sambal",
    desc: "Sambal Bawang, Sambal Terasi, Sambal Hijau",
  },
  {
    id: "Level Pedas",
    label: "Level Pedas",
    desc: "Level 1 - Sedang, Level 2 - Pedas, Level 3 - Ekstra Pedas",
  },
  {
    id: "Pilihan Minuman Paket",
    label: "Pilihan Minuman Paket",
    desc: "Es Teh Segar, Es Jeruk Segar, Air Mineral",
  },
  {
    id: "Level Manis",
    label: "Level Manis",
    desc: "Gula Normal, Gula Sedikit, Tanpa Gula",
  },
  {
    id: "Level Es",
    label: "Level Es",
    desc: "Es Normal, Es Sedikit, Tanpa Es, Hangat",
  },
  {
    id: "Ekstra Topping",
    label: "Ekstra Topping",
    desc: "Tahu, Tempe, Terong, Telur",
  },
];

export default function MenuFormModal({
  isOpen,
  itemToEdit,
  onClose,
  onSave,
}: MenuFormModalProps) {
  const [availableCategories, setAvailableCategories] = useState<string[]>([]);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("Menu Ayam Nyamleng");
  const [isCustomCategory, setIsCustomCategory] = useState(false);
  const [customCategoryInput, setCustomCategoryInput] = useState("");

  const [priceStr, setPriceStr] = useState<string>("15.000");
  const [hppStr, setHppStr] = useState<string>("8.000");
  const [taxPercent, setTaxPercent] = useState<number>(0);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [isActive, setIsActive] = useState(true);
  const [allowedAddOnCategories, setAllowedAddOnCategories] = useState<
    string[]
  >([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [targetMargin, setTargetMargin] = useState<number>(45);
  const [imageMeta, setImageMeta] = useState<{
    width: number;
    height: number;
    kb: number;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      const cats = getStoredCategories();
      setAvailableCategories(cats);
      setErrorMessage(null);
      setIsSaving(false);

      if (itemToEdit) {
        setName(itemToEdit.name);
        setDescription(itemToEdit.description || "");
        const isPreset = cats.includes(itemToEdit.category);
        if (isPreset) {
          setCategory(itemToEdit.category);
          setIsCustomCategory(false);
        } else {
          setCategory(itemToEdit.category);
          setIsCustomCategory(true);
          setCustomCategoryInput(itemToEdit.category);
        }
        setPriceStr(new Intl.NumberFormat("id-ID").format(itemToEdit.price || 0));
        setHppStr(new Intl.NumberFormat("id-ID").format(itemToEdit.hpp || 0));
        setTaxPercent(itemToEdit.taxPercent ?? 0);
        setImageUrl(itemToEdit.imageUrl || null);
        setIsActive(itemToEdit.isActive);

        if (Array.isArray(itemToEdit.allowedAddOnCategories)) {
          setAllowedAddOnCategories(itemToEdit.allowedAddOnCategories);
        } else {
          const catLower = itemToEdit.category.toLowerCase();
          if (
            catLower.includes("paket") ||
            itemToEdit.name.toLowerCase().includes("paket")
          ) {
            setAllowedAddOnCategories([
              "Pilihan Nasi",
              "Pilihan Sambal",
              "Level Pedas",
              "Pilihan Minuman Paket",
              "Level Manis",
              "Level Es",
              "Ekstra Topping",
            ]);
          } else if (catLower.includes("minuman")) {
            setAllowedAddOnCategories([
              "Level Manis",
              "Level Es",
              "Ekstra Topping",
            ]);
          } else {
            setAllowedAddOnCategories([
              "Pilihan Nasi",
              "Pilihan Sambal",
              "Level Pedas",
              "Ekstra Topping",
            ]);
          }
        }

        const initPrice = itemToEdit.price || 0;
        const initHpp = itemToEdit.hpp || 0;
        if (initPrice > 0) {
          setTargetMargin(
            Math.max(0, Math.round(((initPrice - initHpp) / initPrice) * 100))
          );
        }
      } else {
        setName("");
        setDescription("");
        setCategory(cats[0] || "Menu Ayam Nyamleng");
        setIsCustomCategory(false);
        setCustomCategoryInput("");
        setPriceStr("15.000");
        setHppStr("8.000");
        setTargetMargin(47);
        setTaxPercent(0);
        setImageUrl(null);
        setIsActive(true);
        setAllowedAddOnCategories([
          "Pilihan Nasi",
          "Pilihan Sambal",
          "Level Pedas",
          "Ekstra Topping",
        ]);
      }
    });
    return () => cancelAnimationFrame(id);
  }, [itemToEdit, isOpen]);

  const parseNumber = (val: string) => {
    const clean = val.replace(/\D/g, "");
    return clean ? parseInt(clean, 10) : 0;
  };

  const formatNumber = (val: string | number) => {
    const raw = String(val).replace(/\D/g, "");
    if (!raw) return "";
    return new Intl.NumberFormat("id-ID").format(parseInt(raw, 10));
  };

  const numPrice = parseNumber(priceStr);
  const numHpp = parseNumber(hppStr);

  const handleImageFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const src = e.target?.result as string;
      if (!src) return;

      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const MAX_DIMENSION = 1200;
        const longestSide = Math.max(img.width, img.height);
        const scale = longestSide > MAX_DIMENSION ? MAX_DIMENSION / longestSide : 1;

        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));

        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = "high";
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        }

        // Modern HD WebP encoding (3x sharper than legacy 400px JPEG 50%, stays lightweight)
        let encoded = canvas.toDataURL("image/webp", 0.86);
        if (!encoded.startsWith("data:image/webp")) {
          encoded = canvas.toDataURL("image/jpeg", 0.88);
        } else if (encoded.length > 360000) {
          // Gently optimize ultra-dense photos so Supabase & cache stay snappy
          encoded = canvas.toDataURL("image/webp", 0.8);
        }

        setImageUrl(encoded);
        setImageMeta({
          width: canvas.width,
          height: canvas.height,
          kb: Math.max(1, Math.round((encoded.length * 3) / 4 / 1024)),
        });
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleImageFile(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith("image/")) handleImageFile(file);
  };

  const toggleAddOnCategory = (groupId: string) => {
    setAllowedAddOnCategories((prev) => {
      const cleanTarget = groupId.toLowerCase().replace(/[^\w\s]/g, "").trim();
      const exists = prev.some(
        (c) => c.toLowerCase().replace(/[^\w\s]/g, "").trim() === cleanTarget
      );
      if (exists) {
        return prev.filter(
          (c) => c.toLowerCase().replace(/[^\w\s]/g, "").trim() !== cleanTarget
        );
      }
      return [...prev, groupId];
    });
  };

  const handleTargetMarginChange = (marginVal: number) => {
    setTargetMargin(marginVal);
    if (marginVal < 100 && numHpp > 0) {
      const calculatedPrice = Math.round(numHpp / (1 - marginVal / 100));
      setPriceStr(formatNumber(calculatedPrice));
    }
  };

  const handlePriceChange = (valStr: string) => {
    const formatted = formatNumber(valStr);
    setPriceStr(formatted);
    const p = parseNumber(formatted);
    if (p > 0) {
      const effMargin = Math.max(0, Math.round(((p - numHpp) / p) * 100));
      setTargetMargin(effMargin);
    }
  };

  const handleHppChange = (valStr: string) => {
    const formatted = formatNumber(valStr);
    setHppStr(formatted);
    const h = parseNumber(formatted);
    if (numPrice > 0) {
      const effMargin = Math.max(
        0,
        Math.round(((numPrice - h) / numPrice) * 100)
      );
      setTargetMargin(effMargin);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!name.trim()) {
      setErrorMessage("Nama Menu Produk wajib diisi.");
      if (formRef.current) formRef.current.scrollTop = 0;
      if (nameInputRef.current) nameInputRef.current.focus();
      return;
    }

    if (numPrice <= 0) {
      setErrorMessage("Harga Jual harus lebih dari Rp 0.");
      return;
    }

    setIsSaving(true);

    try {
      const finalCategory = isCustomCategory
        ? customCategoryInput.trim() || "Menu Alacarte"
        : category;

      if (isCustomCategory && customCategoryInput.trim()) {
        addNewCategoryOptimistic(customCategoryInput.trim());
      }

      const newItem: MenuItem = {
        id: itemToEdit ? itemToEdit.id : `menu-${Date.now()}`,
        name: name.trim(),
        description: description.trim() || null,
        category: finalCategory,
        price: numPrice,
        hpp: numHpp,
        taxPercent: Number(taxPercent),
        imageUrl: imageUrl || null,
        icon: null,
        isActive,
        allowedAddOnCategories:
          allowedAddOnCategories.length > 0 ? allowedAddOnCategories : null,
      };

      try {
        await onSave(newItem);
      } catch (err: unknown) {
        const errObj = err instanceof Error ? err : null;
        if (
          errObj?.message?.includes("exceeded the quota") ||
          errObj?.name === "QuotaExceededError"
        ) {
          const fallbackItem = { ...newItem, imageUrl: null };
          await onSave(fallbackItem);
        } else {
          throw err;
        }
      }
    } catch (err: unknown) {
      console.error("Save menu error:", err);
      const msg = err instanceof Error ? err.message : "Terjadi kesalahan";
      setErrorMessage(`Gagal menyimpan menu: ${msg}`);
    } finally {
      setIsSaving(false);
    }
  };

  const marginPercent =
    numPrice > 0 ? Math.round(((numPrice - numHpp) / numPrice) * 100) : 0;
  const profitAmount = numPrice - numHpp;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="w-[96vw] sm:w-[94vw] md:max-w-3xl lg:max-w-4xl p-0 overflow-hidden bg-surface-card border border-border-warm shadow-ambient-lg rounded-3xl flex flex-col max-h-[90vh]"
      >
        {/* Header — Espresso Ink */}
        <div className="bg-[#181412] px-5 py-4 text-white flex items-center justify-between shrink-0 border-b border-[#2A2420]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-brand-500 text-white flex items-center justify-center shrink-0">
              <ImageIcon className="w-5 h-5" strokeWidth={1.85} />
            </div>
            <div>
              <DialogTitle className="font-heading text-base font-bold text-white">
                {itemToEdit ? `Edit Menu: ${itemToEdit.name}` : "Tambah Menu Baru"}
              </DialogTitle>
              <p className="text-xs text-[#B6ADA5]">
                Tersinkronisasi otomatis ke Kasir POS, Supabase &amp; Menu Digital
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

        {errorMessage && (
          <div className="mx-5 mt-4 p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/50 rounded-xl flex items-center gap-2 text-rose-600 dark:text-rose-300 text-xs font-semibold">
            <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={2} />
            <span>{errorMessage}</span>
          </div>
        )}

        <form
          ref={formRef}
          onSubmit={handleSubmit}
          className="p-5 sm:p-6 space-y-5 overflow-y-auto flex-1 bg-surface-canvas/40"
        >
          {/* Image Upload */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-ink-primary">
                Foto Produk (Auto HD 1200px WebP)
              </label>
              <span className="text-[11px] text-ink-muted">
                Rasio 4:3 disarankan • Sinkron ke Kasir &amp; Menu Digital
              </span>
            </div>

            <div
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={`relative border-2 border-dashed rounded-2xl transition-all cursor-pointer overflow-hidden ${
                isDragging
                  ? "border-brand-500 bg-brand-50/60"
                  : "border-border-warm hover:border-brand-400 bg-surface-card"
              }`}
            >
              {imageUrl ? (
                <div className="relative group">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={imageUrl}
                    alt="Preview Menu"
                    onLoad={(e) => {
                      const el = e.currentTarget;
                      const kb = imageUrl.startsWith("data:")
                        ? Math.max(
                            1,
                            Math.round(
                              ((imageUrl.length - imageUrl.indexOf(",") - 1) * 3) /
                                4 /
                                1024
                            )
                          )
                        : 0;
                      setImageMeta({
                        width: el.naturalWidth,
                        height: el.naturalHeight,
                        kb,
                      });
                    }}
                    className="w-full h-40 object-cover"
                  />
                  {imageMeta && (
                    <div
                      className={`absolute top-2.5 left-2.5 z-10 px-2.5 py-1 rounded-full text-[10.5px] font-bold backdrop-blur-md shadow-sm tabular-nums ${
                        Math.max(imageMeta.width, imageMeta.height) >= 850
                          ? "bg-forest-600/90 text-white"
                          : "bg-gold-600/95 text-white"
                      }`}
                    >
                      {Math.max(imageMeta.width, imageMeta.height) >= 850
                        ? `HD • ${imageMeta.width}×${imageMeta.height}${
                            imageMeta.kb ? ` • ${imageMeta.kb} KB` : ""
                          }`
                        : `Resolusi Rendah (${imageMeta.width}×${imageMeta.height}) — Ganti Foto HD`}
                    </div>
                  )}
                  <div className="absolute inset-0 bg-[#181412]/65 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white font-semibold gap-2 text-xs backdrop-blur-xs">
                    <Upload className="w-4 h-4" strokeWidth={2} />
                    <span>Ganti Foto Menu (Auto HD WebP)</span>
                  </div>
                </div>
              ) : (
                <div className="p-5 text-center flex flex-col items-center justify-center gap-2 text-ink-muted">
                  <div className="w-10 h-10 bg-brand-50 dark:bg-brand-500/15 text-brand-500 rounded-xl flex items-center justify-center">
                    <Upload className="w-5 h-5" strokeWidth={1.85} />
                  </div>
                  <div>
                    <span className="font-semibold text-ink-primary block text-xs">
                      Klik atau seret foto produk ke sini
                    </span>
                    <span className="text-[11px] text-ink-muted">
                      JPG, PNG, WebP — otomatis dioptimalkan ke HD 1200px WebP
                    </span>
                  </div>
                </div>
              )}

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>
          </div>

          {/* Fields Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="space-y-1.5 md:col-span-2">
              <label className="text-xs font-semibold text-ink-primary block">
                Nama Menu <span className="text-rose-600">*</span>
              </label>
              <Input
                ref={nameInputRef}
                type="text"
                placeholder="Contoh: Ayam Bakar Bumbu Madu Nyamleng"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="h-10 text-sm font-semibold bg-surface-card border-border-warm rounded-xl w-full"
                required
              />
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-ink-primary">
                  Deskripsi Menu
                </label>
                <span className="text-[11px] text-ink-muted">
                  Tampil di Menu Digital pelanggan
                </span>
              </div>
              <Textarea
                placeholder="Deskripsikan cita rasa, porsi, atau pelengkap menu..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={2}
                className="text-xs bg-surface-card border-border-warm rounded-xl min-h-[72px] resize-y w-full"
              />
            </div>

            {/* Category Selector */}
            <div className="space-y-2 md:col-span-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-ink-primary">
                  Wadah Kategori
                </label>
                <button
                  type="button"
                  onClick={() => setIsCustomCategory(!isCustomCategory)}
                  className="text-xs font-semibold text-brand-600 hover:underline cursor-pointer"
                >
                  {isCustomCategory ? "Pilih dari Kategori Ada" : "+ Kategori Baru"}
                </button>
              </div>

              {isCustomCategory ? (
                <Input
                  type="text"
                  placeholder="Ketik nama kategori baru..."
                  value={customCategoryInput}
                  onChange={(e) => setCustomCategoryInput(e.target.value)}
                  className="h-10 text-xs font-semibold bg-surface-card border-border-warm rounded-xl w-full"
                  required
                />
              ) : (
                <div className="flex flex-wrap gap-2">
                  {availableCategories.map((cat) => {
                    const Icon = getCategoryIcon(cat);
                    const isSelected = category === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCategory(cat)}
                        className={`px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer inline-flex items-center gap-1.5 border ${
                          isSelected
                            ? "bg-[#181412] text-white border-[#181412] dark:bg-brand-500 dark:border-brand-500 shadow-xs"
                            : "bg-surface-card text-ink-secondary hover:text-ink-primary border-border-warm hover:bg-surface-muted"
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" strokeWidth={1.85} />
                        <span>{cat}</span>
                        {isSelected && <Check className="w-3.5 h-3.5" strokeWidth={2.5} />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Per-MenuItem Add-On Group Toggles */}
            <div className="md:col-span-2 p-4 bg-surface-card rounded-2xl border border-border-warm space-y-3">
              <div>
                <span className="font-heading font-bold text-xs sm:text-sm text-ink-primary flex items-center gap-2">
                  <Sparkles
                    className="w-4 h-4 text-gold-500"
                    strokeWidth={1.85}
                  />
                  Grup Varian &amp; Add-On Aktif untuk Menu Ini
                </span>
                <p className="text-[11px] text-ink-muted mt-0.5">
                  Tentukan opsi kustomisasi yang muncul saat kasir atau pembeli
                  memilih menu ini.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {ADDON_TOGGLE_GROUPS.map((grp) => {
                  const cleanGrp = grp.id
                    .toLowerCase()
                    .replace(/[^\w\s]/g, "")
                    .trim();
                  const isEnabled = allowedAddOnCategories.some(
                    (c) =>
                      c.toLowerCase().replace(/[^\w\s]/g, "").trim() ===
                      cleanGrp
                  );
                  return (
                    <button
                      key={grp.id}
                      type="button"
                      onClick={() => toggleAddOnCategory(grp.id)}
                      className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between gap-2 ${
                        isEnabled
                          ? "bg-forest-50 dark:bg-forest-700/20 border-forest-200 dark:border-forest-600/40"
                          : "bg-surface-canvas/60 border-border-warm opacity-65 hover:opacity-100"
                      }`}
                    >
                      <div className="min-w-0">
                        <span className="font-semibold text-xs text-ink-primary block truncate">
                          {grp.label}
                        </span>
                        <span className="text-[10px] text-ink-muted block truncate">
                          {grp.desc}
                        </span>
                      </div>

                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                          isEnabled
                            ? "bg-forest-600 text-white"
                            : "bg-surface-muted text-ink-muted"
                        }`}
                      >
                        {isEnabled ? "ON" : "OFF"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Smart Target Margin Calculator */}
            <div className="md:col-span-2 p-4 bg-gold-50/70 dark:bg-gold-600/10 rounded-2xl border border-gold-200 dark:border-gold-500/30 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-gold-500 text-white flex items-center justify-center shrink-0">
                    <Calculator className="w-4 h-4" strokeWidth={2} />
                  </div>
                  <div>
                    <span className="font-heading font-bold text-xs sm:text-sm text-ink-primary block">
                      Kalkulator Target Margin (%)
                    </span>
                    <span className="text-[11px] text-ink-secondary">
                      Hitung rekomendasi harga jual otomatis berdasarkan modal HPP
                    </span>
                  </div>
                </div>

                <div className="relative w-24 shrink-0">
                  <Input
                    type="number"
                    value={targetMargin || ""}
                    onChange={(e) =>
                      handleTargetMarginChange(Number(e.target.value))
                    }
                    className="h-9 text-sm font-bold tabular-nums text-center pr-7 bg-surface-card border-border-warm rounded-xl"
                    min={0}
                    max={99}
                  />
                  <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-gold-600 select-none">
                    %
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap pt-2 border-t border-gold-200/70 dark:border-gold-500/20">
                <span className="text-[11px] font-semibold text-ink-secondary mr-1">
                  Preset:
                </span>
                {[25, 35, 45, 50, 60, 70].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => handleTargetMarginChange(m)}
                    className={`h-7 px-2.5 text-xs font-semibold rounded-lg cursor-pointer transition-all tabular-nums ${
                      targetMargin === m
                        ? "bg-gold-500 text-white shadow-xs"
                        : "bg-surface-card border border-border-warm text-ink-primary hover:bg-surface-muted"
                    }`}
                  >
                    {m}%
                  </button>
                ))}
              </div>
            </div>

            {/* Pricing & HPP */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-ink-primary block">
                Harga Jual (Rp) <span className="text-rose-600">*</span>
              </label>
              <div className="relative flex items-center">
                <span className="absolute left-3.5 font-semibold text-ink-muted text-xs select-none">
                  Rp
                </span>
                <Input
                  type="text"
                  inputMode="numeric"
                  value={priceStr}
                  onChange={(e) => handlePriceChange(e.target.value)}
                  className="pl-10 pr-3 h-10 text-sm font-heading font-bold tabular-nums bg-surface-card border-border-warm rounded-xl text-brand-600 dark:text-brand-400 w-full"
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-ink-primary block">
                HPP / Modal Porsi (Rp) <span className="text-rose-600">*</span>
              </label>
              <div className="relative flex items-center">
                <span className="absolute left-3.5 font-semibold text-ink-muted text-xs select-none">
                  Rp
                </span>
                <Input
                  type="text"
                  inputMode="numeric"
                  value={hppStr}
                  onChange={(e) => handleHppChange(e.target.value)}
                  className="pl-10 pr-3 h-10 text-sm font-semibold tabular-nums bg-surface-card border-border-warm rounded-xl w-full"
                  required
                />
              </div>
            </div>
          </div>

          {/* Live Profit Breakdown */}
          <div className="p-4 bg-surface-card rounded-2xl border border-border-warm grid grid-cols-3 gap-2 text-center tabular-nums">
            <div>
              <span className="text-[11px] text-ink-muted font-medium block mb-0.5">
                Laba Per Porsi
              </span>
              <span className="font-heading font-bold text-forest-600 dark:text-forest-200 text-sm sm:text-base">
                Rp {profitAmount.toLocaleString("id-ID")}
              </span>
            </div>

            <div>
              <span className="text-[11px] text-ink-muted font-medium block mb-0.5">
                Margin Bersih
              </span>
              <span
                className={`font-heading font-bold text-sm sm:text-base ${
                  marginPercent >= 40
                    ? "text-forest-600 dark:text-forest-200"
                    : "text-gold-600"
                }`}
              >
                {marginPercent}%
              </span>
            </div>

            <div>
              <span className="text-[11px] text-ink-muted font-medium block mb-0.5">
                Status PB1
              </span>
              <span className="font-semibold text-ink-primary text-xs sm:text-sm">
                Bebas Pajak (0%)
              </span>
            </div>
          </div>

          <label className="flex items-center gap-3 p-3.5 rounded-2xl bg-surface-card border border-border-warm cursor-pointer">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="w-4.5 h-4.5 rounded accent-brand-500 cursor-pointer"
            />
            <span className="text-xs font-semibold text-ink-primary">
              Aktifkan menu di Kasir POS &amp; Menu Digital (tersedia untuk dipesan)
            </span>
          </label>

          {/* Footer */}
          <div className="pt-3 border-t border-border-warm flex items-center justify-end gap-2.5 shrink-0">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={isSaving}
              className="h-10 px-5 text-xs font-semibold rounded-xl border-border-warm cursor-pointer"
            >
              Batal
            </Button>

            <Button
              type="submit"
              disabled={isSaving}
              className="h-10 px-6 text-xs font-bold gap-2 rounded-xl bg-brand-500 hover:bg-brand-600 text-white shadow-[0_6px_16px_rgba(200,67,27,0.28)] cursor-pointer disabled:opacity-50"
            >
              <Save className="w-4 h-4" strokeWidth={2} />
              <span>{isSaving ? "Menyimpan..." : "Simpan Menu"}</span>
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
