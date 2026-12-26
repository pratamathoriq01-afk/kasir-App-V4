"use client";

import { useState, useEffect } from "react";
import { MenuItem } from "@/types";
import {
  getStoredCategories,
  addNewCategoryOptimistic,
  renameCategoryOptimistic,
  deleteCategoryOptimistic,
  subscribePOSSync,
} from "@/lib/data-service";
import { getCategoryIcon } from "@/lib/category-icons";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Layers, Plus, Edit2, Trash2, Check, X } from "lucide-react";
import { toast } from "sonner";

interface CategoryManagementModalProps {
  isOpen: boolean;
  onClose: () => void;
  menuItems: MenuItem[];
  onCategoriesChange?: (
    newCategories: string[],
    updatedItems?: MenuItem[]
  ) => void;
}

export default function CategoryManagementModal({
  isOpen,
  onClose,
  menuItems,
  onCategoriesChange,
}: CategoryManagementModalProps) {
  const [categories, setCategories] = useState<string[]>([]);
  const [newCatName, setNewCatName] = useState("");
  const [editingCatIndex, setEditingCatIndex] = useState<number | null>(null);
  const [editValue, setEditValue] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);

  const refreshCategories = () => {
    setCategories(getStoredCategories());
  };

  useEffect(() => {
    if (!isOpen) return;
    const id = requestAnimationFrame(() => {
      refreshCategories();
      setEditingCatIndex(null);
      setNewCatName("");
    });
    return () => cancelAnimationFrame(id);
  }, [isOpen]);

  useEffect(() => {
    const unsubscribe = subscribePOSSync((type) => {
      if (type === "CATEGORY_UPDATED" || type === "MENU_UPDATED") {
        refreshCategories();
      }
    });
    return unsubscribe;
  }, []);

  if (!isOpen) return null;

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newCatName.trim();
    if (!trimmed) return;

    if (categories.some((c) => c.toLowerCase() === trimmed.toLowerCase())) {
      toast.warning(`Kategori "${trimmed}" sudah ada`);
      return;
    }

    setIsProcessing(true);
    const updated = await addNewCategoryOptimistic(trimmed);
    setCategories(updated);
    setNewCatName("");
    setIsProcessing(false);
    if (onCategoriesChange) onCategoriesChange(updated);
    toast.success(`Kategori "${trimmed}" ditambahkan`);
  };

  const handleStartEdit = (index: number, cat: string) => {
    setEditingCatIndex(index);
    setEditValue(cat);
  };

  const handleSaveRename = async (oldName: string) => {
    const trimmed = editValue.trim();
    if (!trimmed || trimmed === oldName) {
      setEditingCatIndex(null);
      return;
    }

    setIsProcessing(true);
    const result = await renameCategoryOptimistic(oldName, trimmed, menuItems);
    setCategories(result.categories);
    setEditingCatIndex(null);
    setIsProcessing(false);
    if (onCategoriesChange) onCategoriesChange(result.categories, result.items);
    toast.success(`Kategori diubah menjadi "${trimmed}"`);
  };

  const handleDeleteCategory = (catToDelete: string) => {
    const count = menuItems.filter((m) => m.category === catToDelete).length;
    toast(`Hapus kategori "${catToDelete}"?`, {
      description:
        count > 0
          ? `${count} menu di dalamnya akan dipindahkan ke "Menu Alacarte".`
          : "Kategori ini akan dihapus dari daftar wadah.",
      action: {
        label: "Hapus",
        onClick: async () => {
          setIsProcessing(true);
          const result = await deleteCategoryOptimistic(
            catToDelete,
            "Menu Alacarte",
            menuItems
          );
          setCategories(result.categories);
          setIsProcessing(false);
          if (onCategoriesChange)
            onCategoriesChange(result.categories, result.items);
          toast.success(`Kategori "${catToDelete}" dihapus`);
        },
      },
    });
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="w-[96vw] sm:w-[92vw] md:max-w-2xl p-0 overflow-hidden bg-surface-card border border-border-warm shadow-ambient-lg rounded-3xl"
      >
        {/* Header */}
        <div className="bg-[#181412] text-white px-5 py-4 flex items-center justify-between border-b border-[#2A2420]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-brand-500 text-white flex items-center justify-center shrink-0">
              <Layers className="w-5 h-5" strokeWidth={1.85} />
            </div>
            <div>
              <DialogTitle className="font-heading text-base font-bold text-white">
                Kelola Wadah Kategori
              </DialogTitle>
              <p className="text-xs text-[#B6ADA5]">
                Tambah, ubah nama, atau rapikan pengelompokan katalog menu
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

        <div className="p-5 space-y-4 max-h-[72vh] overflow-y-auto bg-surface-canvas/40">
          <form
            onSubmit={handleAddCategory}
            className="bg-surface-card p-4 rounded-2xl border border-border-warm space-y-2.5"
          >
            <label className="block text-xs font-semibold text-ink-primary">
              Tambah Kategori Baru
            </label>
            <div className="flex gap-2">
              <Input
                type="text"
                placeholder="Contoh: Menu Bebek Presto, Aneka Sambal..."
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                className="h-9.5 text-xs bg-surface-canvas border-border-warm font-medium rounded-xl"
              />
              <Button
                type="submit"
                disabled={!newCatName.trim() || isProcessing}
                className="h-9.5 px-4 bg-brand-500 hover:bg-brand-600 text-white font-semibold text-xs shrink-0 cursor-pointer rounded-xl gap-1.5"
              >
                <Plus className="w-4 h-4" strokeWidth={2.2} />
                <span>Tambah</span>
              </Button>
            </div>
          </form>

          <div className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <span className="font-heading text-xs font-bold text-ink-primary tabular-nums">
                Daftar Kategori Aktif ({categories.length})
              </span>
              <span className="text-[11px] text-ink-muted">
                Klik ikon edit untuk mengubah nama
              </span>
            </div>

            <div className="space-y-2">
              {categories.map((cat, index) => {
                const count = menuItems.filter((m) => m.category === cat).length;
                const isEditing = editingCatIndex === index;
                const Icon = getCategoryIcon(cat);

                return (
                  <div
                    key={cat + index}
                    className="p-3 bg-surface-card border border-border-warm rounded-2xl flex items-center justify-between gap-3 transition-colors hover:border-brand-200"
                  >
                    {isEditing ? (
                      <div className="flex items-center gap-2 flex-1">
                        <Input
                          type="text"
                          value={editValue}
                          onChange={(e) => setEditValue(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") handleSaveRename(cat);
                            if (e.key === "Escape") setEditingCatIndex(null);
                          }}
                          autoFocus
                          className="h-9 text-xs font-semibold bg-surface-canvas border-border-warm rounded-xl"
                        />
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => handleSaveRename(cat)}
                          className="h-9 w-9 text-forest-600 hover:bg-forest-50 cursor-pointer shrink-0 rounded-xl"
                        >
                          <Check className="w-4 h-4" strokeWidth={2.2} />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => setEditingCatIndex(null)}
                          className="h-9 w-9 text-rose-600 hover:bg-rose-50 cursor-pointer shrink-0 rounded-xl"
                        >
                          <X className="w-4 h-4" strokeWidth={2} />
                        </Button>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <div className="w-8 h-8 rounded-xl bg-brand-50 dark:bg-brand-500/15 text-brand-500 flex items-center justify-center shrink-0">
                            <Icon className="w-4 h-4" strokeWidth={1.85} />
                          </div>
                          <span className="text-xs sm:text-sm font-semibold text-ink-primary truncate">
                            {cat}
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-[10.5px] font-semibold bg-surface-muted text-ink-secondary tabular-nums shrink-0">
                            {count} menu
                          </span>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => handleStartEdit(index, cat)}
                            className="h-8 w-8 text-ink-muted hover:text-ink-primary hover:bg-surface-muted cursor-pointer rounded-xl"
                            title="Ganti nama"
                          >
                            <Edit2 className="w-3.5 h-3.5" strokeWidth={1.85} />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => handleDeleteCategory(cat)}
                            className="h-8 w-8 text-ink-muted hover:text-rose-600 hover:bg-rose-50 cursor-pointer rounded-xl"
                            title="Hapus kategori"
                          >
                            <Trash2 className="w-3.5 h-3.5" strokeWidth={1.85} />
                          </Button>
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="px-5 py-3.5 bg-surface-card border-t border-border-warm flex justify-end">
          <Button
            type="button"
            onClick={onClose}
            className="h-9.5 px-6 font-semibold text-xs rounded-xl bg-[#181412] hover:bg-[#2E2723] text-white dark:bg-brand-500 cursor-pointer"
          >
            Selesai
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
