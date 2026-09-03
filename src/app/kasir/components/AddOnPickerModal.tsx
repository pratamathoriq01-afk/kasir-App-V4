"use client";

import { useState, useEffect } from "react";
import { MenuItem, AddOn } from "@/types";
import { getStoredMenuItems } from "@/lib/data-service";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Check } from "lucide-react";

interface AddOnPickerModalProps {
  isOpen: boolean;
  menuItem: MenuItem | null;
  availableAddOns: AddOn[];
  onConfirm: (item: MenuItem, selectedAddOns: AddOn[]) => void;
  onDirectAdd: (item: MenuItem) => void;
  onClose: () => void;
}

export default function AddOnPickerModal({
  isOpen,
  menuItem,
  availableAddOns,
  onConfirm,
  onDirectAdd,
  onClose,
}: AddOnPickerModalProps) {
  const [selectedAddOns, setSelectedAddOns] = useState<AddOn[]>([]);

  useEffect(() => {
    if (isOpen) {
      setSelectedAddOns([]);
    }
  }, [isOpen, menuItem]);

  if (!menuItem) return null;

  const catLower = (menuItem.category || "").toLowerCase();
  const nameLower = (menuItem.name || "").toLowerCase();

  const isDrinkItem =
    catLower.includes("minuman") ||
    catLower.includes("drink") ||
    nameLower.includes("es teh") ||
    nameLower.includes("es jeruk");

  const isPaketItem =
    catLower.includes("paket") ||
    catLower.includes("bundling") ||
    nameLower.includes("paket") ||
    nameLower.includes("bundling");

  const isFoodItem = !isDrinkItem;

  const allowedCats = Array.isArray(menuItem.allowedAddOnCategories)
    ? menuItem.allowedAddOnCategories
    : null;

  // Filter only active add-ons (can be turned ON/OFF)
  const activeAddOns = availableAddOns.filter((a) => a.isActive !== false);

  // Resilient category check matching clean string
  const isGroupAllowed = (standardGroup: string, defaultCheck: boolean) => {
    if (allowedCats && allowedCats.length > 0) {
      const cleanStandard = standardGroup.toLowerCase().replace(/[^\w\s]/g, "").trim();
      return allowedCats.some((c) => {
        const cleanC = c.toLowerCase().replace(/[^\w\s]/g, "").trim();
        return cleanC === cleanStandard || cleanC.includes(cleanStandard) || cleanStandard.includes(cleanC);
      });
    }
    return defaultCheck;
  };

  const matchCategory = (addonCat: string | null | undefined, targetStandard: string) => {
    const a = (addonCat || "").toLowerCase().replace(/[^\w\s]/g, "").trim();
    const t = targetStandard.toLowerCase().replace(/[^\w\s]/g, "").trim();
    return a === t || a.includes(t) || t.includes(a);
  };

  // 1. Pilihan Nasi
  const rawNasiAddOns = activeAddOns.filter((a) => {
    return matchCategory(a.category, "Pilihan Nasi") || (a.name.toLowerCase().includes("nasi") && !a.name.toLowerCase().includes("paket"));
  });
  const nasiAddOns = isGroupAllowed("Pilihan Nasi", isFoodItem) ? rawNasiAddOns : [];

  // 2. Pilihan Sambal
  const rawSambalAddOns = activeAddOns.filter((a) => {
    if (rawNasiAddOns.some((n) => n.id === a.id)) return false;
    return (
      matchCategory(a.category, "Pilihan Sambal") ||
      (a.name.toLowerCase().includes("sambal") && !matchCategory(a.category, "Pilihan Nasi"))
    );
  });
  const sambalAddOns = isGroupAllowed("Pilihan Sambal", isFoodItem) ? rawSambalAddOns : [];

  // 3. Level Pedas
  const rawPedasAddOns = activeAddOns.filter((a) => {
    if (rawNasiAddOns.some((n) => n.id === a.id) || rawSambalAddOns.some((s) => s.id === a.id)) return false;
    return (
      matchCategory(a.category, "Level Pedas") ||
      (a.name.toLowerCase().includes("level") && !matchCategory(a.category, "Level Manis") && !matchCategory(a.category, "Level Es"))
    );
  });
  const pedasAddOns = isGroupAllowed("Level Pedas", isFoodItem) ? rawPedasAddOns : [];

  // 4. Pilihan Minuman Paket
  const rawPaketDrinkAddOns = activeAddOns.filter((a) => {
    if (rawNasiAddOns.some((n) => n.id === a.id) || rawSambalAddOns.some((s) => s.id === a.id) || rawPedasAddOns.some((p) => p.id === a.id)) return false;
    return (
      matchCategory(a.category, "Pilihan Minuman Paket") ||
      (a.name.toLowerCase().includes("(paket)") && !a.name.toLowerCase().includes("nasi"))
    );
  });

  // Pull active drink items from store menu for paket drink alternatives
  const etalaseDrinks: AddOn[] = getStoredMenuItems()
    .filter(
      (m) =>
        m.isActive !== false &&
        (m.category.toLowerCase().includes("minuman") || m.category.toLowerCase().includes("drink"))
    )
    .map((m) => ({
      id: `etalase-drink-${m.id}`,
      name: `${m.name} (Paket)`,
      price: 0,
      hpp: m.hpp || 0,
      category: "Pilihan Minuman Paket",
      isActive: true,
    }));

  const combinedPaketDrinkAddOns = [...rawPaketDrinkAddOns];
  for (const ed of etalaseDrinks) {
    const cleanEd = ed.name.toLowerCase().replace(/\s*\(.*?\)/g, "").trim();
    const exists = combinedPaketDrinkAddOns.some((a) => {
      const cleanA = a.name.toLowerCase().replace(/\s*\(.*?\)/g, "").trim();
      return cleanA === cleanEd;
    });
    if (!exists) {
      combinedPaketDrinkAddOns.push(ed);
    }
  }
  const paketDrinkAddOns = isGroupAllowed("Pilihan Minuman Paket", isPaketItem) ? combinedPaketDrinkAddOns : [];

  // 5. Level Manis (Sugar) - Separated from Ice & Drink
  const rawSugarAddOns = activeAddOns.filter((a) => {
    if (
      rawNasiAddOns.some((n) => n.id === a.id) ||
      rawSambalAddOns.some((s) => s.id === a.id) ||
      rawPedasAddOns.some((p) => p.id === a.id) ||
      rawPaketDrinkAddOns.some((d) => d.id === a.id)
    )
      return false;

    const name = a.name.toLowerCase();
    return (
      matchCategory(a.category, "Level Manis") ||
      name.includes("gula normal") ||
      name.includes("gula sedikit") ||
      name.includes("tanpa gula") ||
      (name.includes("gula") && !name.includes("paket"))
    );
  });
  const sugarAddOns = (isPaketItem || isDrinkItem || isGroupAllowed("Level Manis", false)) ? rawSugarAddOns : [];

  // 6. Level Es (Ice & Temperature) - Separated from Sugar & Drink
  const rawIceAddOns = activeAddOns.filter((a) => {
    if (
      rawNasiAddOns.some((n) => n.id === a.id) ||
      rawSambalAddOns.some((s) => s.id === a.id) ||
      rawPedasAddOns.some((p) => p.id === a.id) ||
      rawPaketDrinkAddOns.some((d) => d.id === a.id) ||
      rawSugarAddOns.some((sg) => sg.id === a.id)
    )
      return false;

    const name = a.name.toLowerCase();
    return (
      matchCategory(a.category, "Level Es") ||
      name.includes("es normal") ||
      name.includes("es sedikit") ||
      name.includes("tanpa es") ||
      name.includes("hangat") ||
      name.includes("less ice") ||
      name.includes("no ice")
    );
  });
  const iceAddOns = (isPaketItem || isDrinkItem || isGroupAllowed("Level Es", false)) ? rawIceAddOns : [];

  // 7. Ekstra Topping (Lauk / Topping tambahan)
  const rawToppingAddOns = activeAddOns.filter((a) => {
    return (
      !rawNasiAddOns.some((n) => n.id === a.id) &&
      !rawSambalAddOns.some((s) => s.id === a.id) &&
      !rawPedasAddOns.some((p) => p.id === a.id) &&
      !rawPaketDrinkAddOns.some((d) => d.id === a.id) &&
      !rawSugarAddOns.some((sg) => sg.id === a.id) &&
      !rawIceAddOns.some((i) => i.id === a.id)
    );
  });
  const toppingAddOns = isGroupAllowed("Ekstra Topping", true) ? rawToppingAddOns : [];

  const handleToggleAddOn = (
    addon: AddOn,
    isSingleSelect: boolean,
    groupItems: AddOn[]
  ) => {
    setSelectedAddOns((prev) => {
      const exists = prev.some((a) => a.id === addon.id);
      if (isSingleSelect) {
        if (exists) {
          // Unselect
          return prev.filter((a) => a.id !== addon.id);
        }
        // Replace in same group
        const groupIds = groupItems.map((g) => g.id);
        const filtered = prev.filter((a) => !groupIds.includes(a.id));
        return [...filtered, addon];
      }

      if (exists) {
        return prev.filter((a) => a.id !== addon.id);
      }
      return [...prev, addon];
    });
  };

  const addOnsTotal = selectedAddOns.reduce((sum, a) => sum + (a.price || 0), 0);
  const currentTotal = Number(menuItem.price) + addOnsTotal;

  const renderAddOnGroup = (
    stepNumber: number,
    title: string,
    subtitle: string,
    items: AddOn[],
    isSingleSelect: boolean
  ) => {
    if (items.length === 0) return null;
    return (
      <div className="space-y-2.5">
        <div className="flex items-center justify-between border-b border-border pb-1.5">
          <div className="flex items-center gap-2">
            <span className="w-5 h-5 rounded-full bg-primary/10 text-primary text-[11px] font-black flex items-center justify-center">
              {stepNumber}
            </span>
            <span className="text-xs font-black text-foreground">{title}</span>
          </div>
          <span className="text-[10px] text-muted-foreground font-semibold">
            {subtitle}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {items.map((addon) => {
            const isSelected = selectedAddOns.some((a) => a.id === addon.id);
            return (
              <button
                key={addon.id}
                type="button"
                onClick={() => handleToggleAddOn(addon, isSingleSelect, items)}
                className={`p-3 rounded-2xl border transition-all flex items-center justify-between text-left cursor-pointer ${
                  isSelected
                    ? "bg-primary/10 border-primary shadow-xs ring-2 ring-primary/40 font-bold"
                    : "bg-background border-border hover:border-border/80 hover:bg-muted/40"
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0 pr-1">
                  <div
                    className={`w-5 h-5 rounded-full flex items-center justify-center border transition-all shrink-0 ${
                      isSelected
                        ? "bg-primary text-primary-foreground border-primary"
                        : "border-muted-foreground/40 bg-background"
                    }`}
                  >
                    {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                  </div>
                  <span className="font-bold text-xs text-foreground truncate">
                    {addon.name}
                  </span>
                </div>

                <span className="text-xs font-extrabold font-mono text-primary shrink-0 ml-2">
                  {addon.price > 0 ? `+Rp ${addon.price.toLocaleString("id-ID")}` : "Gratis"}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  let stepCounter = 1;

  const hasAnyActiveAddOn =
    nasiAddOns.length > 0 ||
    sambalAddOns.length > 0 ||
    pedasAddOns.length > 0 ||
    paketDrinkAddOns.length > 0 ||
    sugarAddOns.length > 0 ||
    iceAddOns.length > 0 ||
    toppingAddOns.length > 0;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="w-[94vw] sm:max-w-xl max-h-[90vh] p-0 overflow-hidden bg-card border-border shadow-2xl rounded-3xl flex flex-col">
        {/* Header */}
        <DialogHeader className="p-4 sm:p-5 bg-gradient-to-r from-emerald-800 to-green-700 text-white shrink-0">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div>
                <DialogTitle className="text-base sm:text-lg font-black tracking-tight text-white">
                  {menuItem.name}
                </DialogTitle>
                <p className="text-xs text-emerald-100 font-mono font-bold">
                  Rp {Number(menuItem.price).toLocaleString("id-ID")} / porsi
                </p>
              </div>
            </div>
            <Badge className="bg-amber-500 text-slate-950 font-black text-xs px-2.5 py-0.5">
              {isPaketItem ? "Paket Bundling" : isFoodItem ? "Pilihan Menu" : "Pilihan Minuman"}
            </Badge>
          </div>
        </DialogHeader>

        {/* Add-Ons List Sections */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1 max-h-[60vh]">
          {hasAnyActiveAddOn ? (
            <>
              {/* 1. Nasi */}
              {nasiAddOns.length > 0 &&
                renderAddOnGroup(
                  stepCounter++,
                  "Pilihan Nasi",
                  "(Pilih 1)",
                  nasiAddOns,
                  true
                )}

              {/* 2. Sambal */}
              {sambalAddOns.length > 0 &&
                renderAddOnGroup(
                  stepCounter++,
                  "Pilihan Sambal",
                  "(Pilih 1)",
                  sambalAddOns,
                  true
                )}

              {/* 3. Level Pedas */}
              {pedasAddOns.length > 0 &&
                renderAddOnGroup(
                  stepCounter++,
                  "Level Pedas",
                  "(Pilih 1)",
                  pedasAddOns,
                  true
                )}

              {/* 4. Minuman Paket */}
              {paketDrinkAddOns.length > 0 &&
                renderAddOnGroup(
                  stepCounter++,
                  "Pilihan Minuman Paket",
                  "(Pilih 1)",
                  paketDrinkAddOns,
                  true
                )}

              {/* 5. Level Manis (Terpisah) */}
              {sugarAddOns.length > 0 &&
                renderAddOnGroup(
                  stepCounter++,
                  "Level Manis",
                  "(Pilih 1)",
                  sugarAddOns,
                  true
                )}

              {/* 6. Level Es & Suhu (Terpisah) */}
              {iceAddOns.length > 0 &&
                renderAddOnGroup(
                  stepCounter++,
                  "Level Es",
                  "(Pilih 1)",
                  iceAddOns,
                  true
                )}

              {/* 7. Ekstra Topping */}
              {toppingAddOns.length > 0 &&
                renderAddOnGroup(
                  stepCounter++,
                  "Ekstra Topping",
                  "(Bisa pilih lebih dari satu)",
                  toppingAddOns,
                  false
                )}
            </>
          ) : (
            <div className="py-8 text-center text-muted-foreground text-xs font-bold">
              Tidak ada pilihan tambahan aktif untuk menu ini.
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-4 bg-muted/40 border-t border-border flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 shrink-0">
          <div>
            <span className="text-[10px] text-muted-foreground font-semibold block uppercase tracking-wider">
              Total Harga
            </span>
            <span className="text-lg font-black text-primary font-mono">
              Rp {currentTotal.toLocaleString("id-ID")}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                onDirectAdd(menuItem);
                onClose();
              }}
              className="text-xs font-bold rounded-xl cursor-pointer"
            >
              Lewati Pilihan
            </Button>
            <Button
              type="button"
              onClick={() => {
                onConfirm(menuItem, selectedAddOns);
                onClose();
              }}
              className="bg-primary hover:bg-primary/90 text-primary-foreground font-black text-xs px-5 rounded-xl cursor-pointer shadow-md"
            >
              Simpan ke Keranjang
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
