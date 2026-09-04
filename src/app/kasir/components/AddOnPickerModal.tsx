"use client";

import { useState, useEffect } from "react";
import { MenuItem, AddOn } from "@/types";
import { getStoredMenuItems, getStoredAddOns, fetchAddOnsFromDB } from "@/lib/data-service";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Check, Sparkles, Plus } from "lucide-react";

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
  const [isMobile, setIsMobile] = useState(false);
  const [allAddOns, setAllAddOns] = useState<AddOn[]>(() => {
    if (availableAddOns && availableAddOns.length > 0) return availableAddOns;
    return getStoredAddOns();
  });

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 768);
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  useEffect(() => {
    if (isOpen) {
      setSelectedAddOns([]);
      if (availableAddOns && availableAddOns.length > 0) {
        setAllAddOns(availableAddOns);
      } else {
        const stored = getStoredAddOns();
        if (stored && stored.length > 0) {
          setAllAddOns(stored);
        } else {
          fetchAddOnsFromDB().then((data) => {
            if (data && data.length > 0) setAllAddOns(data);
          });
        }
      }
    }
  }, [isOpen, menuItem, availableAddOns]);

  if (!menuItem) return null;

  const catLower = (menuItem.category || "").toLowerCase();
  const nameLower = (menuItem.name || "").toLowerCase();

  const isDrinkItem =
    catLower.includes("minuman") ||
    catLower.includes("drink") ||
    catLower.includes("beverage") ||
    nameLower.startsWith("es ") ||
    nameLower.includes("es teh") ||
    nameLower.includes("es jeruk") ||
    nameLower.includes("kopi") ||
    nameLower.includes("jus");

  const isPaketItem =
    catLower.includes("paket") ||
    catLower.includes("bundling") ||
    nameLower.includes("paket") ||
    nameLower.includes("bundling");

  const isFoodItem = !isDrinkItem;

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

  const allowedCats = Array.isArray(menuItem.allowedAddOnCategories)
    ? menuItem.allowedAddOnCategories
    : null;

  // Filter only active add-ons
  const activeAddOns = allAddOns.filter((a) => a.isActive !== false);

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

  // 1. Pilihan Nasi (Khusus Makanan - strictly Pilihan Nasi)
  const rawNasiAddOns = activeAddOns.filter(
    (a) => normalizeCat(a.category) === "Pilihan Nasi"
  );
  const nasiAddOns = isFoodItem && isGroupAllowed("Pilihan Nasi", isFoodItem) ? rawNasiAddOns : [];

  // 2. Pilihan Sambal (Khusus Makanan - strictly Pilihan Sambal)
  const rawSambalAddOns = activeAddOns.filter(
    (a) => normalizeCat(a.category) === "Pilihan Sambal"
  );
  const sambalAddOns = isFoodItem && isGroupAllowed("Pilihan Sambal", isFoodItem) ? rawSambalAddOns : [];

  // 3. Level Pedas (Khusus Makanan - strictly Level Pedas)
  const rawPedasAddOns = activeAddOns.filter(
    (a) => normalizeCat(a.category) === "Level Pedas"
  );
  const pedasAddOns = isFoodItem && isGroupAllowed("Level Pedas", isFoodItem) ? rawPedasAddOns : [];

  // 4. Pilihan Minuman Paket (Khusus Paket Bundling/Komplit - strictly Pilihan Minuman Paket)
  const rawPaketDrinkAddOns = activeAddOns.filter(
    (a) => normalizeCat(a.category) === "Pilihan Minuman Paket"
  );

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
  const paketDrinkAddOns = isPaketItem && isGroupAllowed("Pilihan Minuman Paket", isPaketItem) ? combinedPaketDrinkAddOns : [];

  // 5. Level Manis (Minuman atau Paket - strictly Level Manis)
  const rawSugarAddOns = activeAddOns.filter(
    (a) => normalizeCat(a.category) === "Level Manis"
  );
  const sugarAddOns = (isPaketItem || isDrinkItem || isGroupAllowed("Level Manis", false)) ? rawSugarAddOns : [];

  // 6. Level Es (Minuman atau Paket - strictly Level Es)
  const rawIceAddOns = activeAddOns.filter(
    (a) => normalizeCat(a.category) === "Level Es"
  );
  const iceAddOns = (isPaketItem || isDrinkItem || isGroupAllowed("Level Es", false)) ? rawIceAddOns : [];

  // 7. Ekstra Topping (Khusus Makanan - strictly Ekstra Topping)
  const rawToppingAddOns = activeAddOns.filter(
    (a) => normalizeCat(a.category) === "Ekstra Topping"
  );
  const toppingAddOns = isFoodItem && isGroupAllowed("Ekstra Topping", true) ? rawToppingAddOns : [];

  const handleToggleAddOn = (
    addon: AddOn,
    isSingleSelect: boolean,
    groupItems: AddOn[]
  ) => {
    setSelectedAddOns((prev) => {
      const exists = prev.some((a) => a.id === addon.id);
      if (isSingleSelect) {
        if (exists) {
          return prev.filter((a) => a.id !== addon.id);
        }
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

  // Reusable content rendered inside Drawer (Mobile) or Dialog (Desktop)
  const modalInnerContent = (
    <>
      {/* Header */}
      <div className="p-4 sm:p-5 bg-gradient-to-r from-emerald-800 to-green-700 text-white shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div>
              <h3 className="text-base sm:text-lg font-black tracking-tight text-white">
                {menuItem.name}
              </h3>
              <p className="text-xs text-emerald-100 font-mono font-bold">
                Rp {Number(menuItem.price).toLocaleString("id-ID")} / porsi
              </p>
            </div>
          </div>
          <Badge className="bg-amber-500 text-slate-950 font-black text-xs px-2.5 py-0.5">
            {isPaketItem ? "Paket Bundling" : isFoodItem ? "Pilihan Menu" : "Pilihan Minuman"}
          </Badge>
        </div>
      </div>

      {/* Add-Ons List Sections */}
      <div className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1 max-h-[56vh] sm:max-h-[60vh]">
        {hasAnyActiveAddOn ? (
          <>
            {nasiAddOns.length > 0 &&
              renderAddOnGroup(
                stepCounter++,
                "Pilihan Nasi",
                "(Pilih 1)",
                nasiAddOns,
                true
              )}

            {sambalAddOns.length > 0 &&
              renderAddOnGroup(
                stepCounter++,
                "Pilihan Sambal",
                "(Pilih 1)",
                sambalAddOns,
                true
              )}

            {pedasAddOns.length > 0 &&
              renderAddOnGroup(
                stepCounter++,
                "Level Pedas",
                "(Pilih 1)",
                pedasAddOns,
                true
              )}

            {paketDrinkAddOns.length > 0 &&
              renderAddOnGroup(
                stepCounter++,
                "Pilihan Minuman Paket",
                "(Pilih 1)",
                paketDrinkAddOns,
                true
              )}

            {sugarAddOns.length > 0 &&
              renderAddOnGroup(
                stepCounter++,
                "Level Manis",
                "(Pilih 1)",
                sugarAddOns,
                true
              )}

            {iceAddOns.length > 0 &&
              renderAddOnGroup(
                stepCounter++,
                "Level Es",
                "(Pilih 1)",
                iceAddOns,
                true
              )}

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
    </>
  );

  // Responsive Dual-Mode: Sheet (Mobile Drawer) vs Dialog (Windows Desktop)
  if (isMobile) {
    return (
      <Sheet open={isOpen} onOpenChange={(open) => !open && onClose()}>
        <SheetContent
          side="bottom"
          onPointerDownOutside={(e) => e.preventDefault()}
          onInteractOutside={(e) => e.preventDefault()}
          className="h-[88vh] max-h-[88vh] p-0 flex flex-col bg-card border-border shadow-2xl rounded-t-3xl overflow-hidden"
        >
          {/* Visual Drag Handle for Mobile */}
          <div className="w-12 h-1.5 bg-muted-foreground/30 rounded-full mx-auto my-2 shrink-0" />
          <SheetHeader className="sr-only">
            <SheetTitle>{menuItem.name} - Pilihan Tambahan</SheetTitle>
          </SheetHeader>
          {modalInnerContent}
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        onPointerDownOutside={(e) => e.preventDefault()}
        onInteractOutside={(e) => e.preventDefault()}
        className="w-[94vw] sm:max-w-xl max-h-[90vh] p-0 overflow-hidden bg-card border-border shadow-2xl rounded-3xl flex flex-col"
      >
        <DialogHeader className="sr-only">
          <DialogTitle>{menuItem.name} - Pilihan Tambahan</DialogTitle>
        </DialogHeader>
        {modalInnerContent}
      </DialogContent>
    </Dialog>
  );
}
