"use client";

import { useState, useEffect } from "react";
import { MenuItem, AddOn } from "@/types";
import {
  getStoredMenuItems,
  getStoredAddOns,
  fetchAddOnsFromDB,
} from "@/lib/data-service";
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
import { Check, SlidersHorizontal } from "lucide-react";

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
    if (!isOpen) return;
    const id = requestAnimationFrame(() => {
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
    });
    return () => cancelAnimationFrame(id);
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

  const allowedCats = Array.isArray(menuItem.allowedAddOnCategories)
    ? menuItem.allowedAddOnCategories
    : null;

  const activeAddOns = allAddOns.filter((a) => a.isActive !== false);

  const isGroupAllowed = (standardGroup: string, defaultCheck: boolean) => {
    if (allowedCats && allowedCats.length > 0) {
      const cleanStandard = standardGroup
        .toLowerCase()
        .replace(/[^\w\s]/g, "")
        .trim();
      return allowedCats.some((c) => {
        const cleanC = c.toLowerCase().replace(/[^\w\s]/g, "").trim();
        return (
          cleanC === cleanStandard ||
          cleanC.includes(cleanStandard) ||
          cleanStandard.includes(cleanC)
        );
      });
    }
    return defaultCheck;
  };

  const nasiAddOns =
    isFoodItem && isGroupAllowed("Pilihan Nasi", isFoodItem)
      ? activeAddOns.filter((a) => normalizeCat(a.category) === "Pilihan Nasi")
      : [];

  const sambalAddOns =
    isFoodItem && isGroupAllowed("Pilihan Sambal", isFoodItem)
      ? activeAddOns.filter(
          (a) => normalizeCat(a.category) === "Pilihan Sambal"
        )
      : [];

  const pedasAddOns =
    isFoodItem && isGroupAllowed("Level Pedas", isFoodItem)
      ? activeAddOns.filter((a) => normalizeCat(a.category) === "Level Pedas")
      : [];

  const rawPaketDrinkAddOns = activeAddOns.filter(
    (a) => normalizeCat(a.category) === "Pilihan Minuman Paket"
  );

  const etalaseDrinks: AddOn[] = getStoredMenuItems()
    .filter(
      (m) =>
        m.isActive !== false &&
        (m.category.toLowerCase().includes("minuman") ||
          m.category.toLowerCase().includes("drink"))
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
    const cleanEd = ed.name
      .toLowerCase()
      .replace(/\s*\(.*?\)/g, "")
      .trim();
    const exists = combinedPaketDrinkAddOns.some((a) => {
      const cleanA = a.name
        .toLowerCase()
        .replace(/\s*\(.*?\)/g, "")
        .trim();
      return cleanA === cleanEd;
    });
    if (!exists) {
      combinedPaketDrinkAddOns.push(ed);
    }
  }

  const paketDrinkAddOns =
    isPaketItem && isGroupAllowed("Pilihan Minuman Paket", isPaketItem)
      ? combinedPaketDrinkAddOns
      : [];

  const sugarAddOns =
    isPaketItem || isDrinkItem || isGroupAllowed("Level Manis", false)
      ? activeAddOns.filter((a) => normalizeCat(a.category) === "Level Manis")
      : [];

  const iceAddOns =
    isPaketItem || isDrinkItem || isGroupAllowed("Level Es", false)
      ? activeAddOns.filter((a) => normalizeCat(a.category) === "Level Es")
      : [];

  const toppingAddOns =
    isFoodItem && isGroupAllowed("Ekstra Topping", true)
      ? activeAddOns.filter(
          (a) => normalizeCat(a.category) === "Ekstra Topping"
        )
      : [];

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

  const addOnsTotal = selectedAddOns.reduce(
    (sum, a) => sum + (a.price || 0),
    0
  );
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
        <div className="flex items-center justify-between border-b border-border-warm pb-1.5">
          <div className="flex items-center gap-2">
            <span className="w-5 h-5 rounded-full bg-brand-50 dark:bg-brand-500/20 text-brand-600 dark:text-brand-300 text-[11px] font-bold flex items-center justify-center tabular-nums">
              {stepNumber}
            </span>
            <span className="font-heading text-xs font-bold text-ink-primary">
              {title}
            </span>
          </div>
          <span className="text-[10.5px] text-ink-muted font-medium">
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
                    ? "bg-brand-50 dark:bg-brand-500/15 border-brand-500 ring-1 ring-brand-500/30"
                    : "bg-surface-card border-border-warm hover:bg-surface-muted/60"
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0 pr-1">
                  <div
                    className={`w-4.5 h-4.5 rounded-full flex items-center justify-center border transition-all shrink-0 ${
                      isSelected
                        ? "bg-brand-500 text-white border-brand-500"
                        : "border-ink-muted/50 bg-surface-card"
                    }`}
                  >
                    {isSelected && <Check className="w-3 h-3" strokeWidth={3} />}
                  </div>
                  <span className="font-semibold text-xs text-ink-primary truncate">
                    {addon.name}
                  </span>
                </div>

                <span
                  className={`text-xs font-bold tabular-nums shrink-0 ml-2 ${
                    addon.price > 0
                      ? "text-brand-600 dark:text-brand-400"
                      : "text-forest-600 dark:text-forest-200"
                  }`}
                >
                  {addon.price > 0
                    ? `+Rp ${addon.price.toLocaleString("id-ID")}`
                    : "Gratis"}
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

  const modalInnerContent = (
    <>
      {/* Header — Espresso Ink */}
      <div className="px-5 py-4 bg-[#181412] text-white shrink-0 border-b border-[#2A2420]">
        <div className="flex items-center justify-between gap-3 pr-6">
          <div className="flex items-center gap-3 min-w-0">
            {menuItem.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={menuItem.imageUrl}
                alt={menuItem.name}
                className="w-11 h-11 rounded-xl object-cover shrink-0 border border-white/15"
              />
            ) : (
              <div className="w-11 h-11 rounded-xl bg-brand-500/20 text-brand-300 flex items-center justify-center shrink-0 border border-brand-500/30">
                <SlidersHorizontal className="w-5 h-5" strokeWidth={1.85} />
              </div>
            )}
            <div className="min-w-0">
              <h3 className="font-heading text-base font-bold text-white truncate">
                {menuItem.name}
              </h3>
              <p className="text-xs text-[#C5BCB4] tabular-nums font-medium">
                Harga dasar Rp {Number(menuItem.price).toLocaleString("id-ID")} / porsi
              </p>
            </div>
          </div>

          <span className="px-2.5 py-1 rounded-full text-[10px] font-semibold bg-brand-500/20 text-brand-200 border border-brand-500/30 shrink-0">
            {isPaketItem
              ? "Paket Bundling"
              : isFoodItem
              ? "Kustomisasi Menu"
              : "Pilihan Minuman"}
          </span>
        </div>
      </div>

      {/* Add-Ons List */}
      <div className="p-5 overflow-y-auto space-y-5 flex-1 max-h-[56vh] sm:max-h-[60vh] bg-surface-canvas/50">
        {hasAnyActiveAddOn ? (
          <>
            {nasiAddOns.length > 0 &&
              renderAddOnGroup(
                stepCounter++,
                "Pilihan Nasi",
                "Pilih 1",
                nasiAddOns,
                true
              )}
            {sambalAddOns.length > 0 &&
              renderAddOnGroup(
                stepCounter++,
                "Pilihan Sambal",
                "Pilih 1",
                sambalAddOns,
                true
              )}
            {pedasAddOns.length > 0 &&
              renderAddOnGroup(
                stepCounter++,
                "Level Pedas",
                "Pilih 1",
                pedasAddOns,
                true
              )}
            {paketDrinkAddOns.length > 0 &&
              renderAddOnGroup(
                stepCounter++,
                "Pilihan Minuman Paket",
                "Pilih 1",
                paketDrinkAddOns,
                true
              )}
            {sugarAddOns.length > 0 &&
              renderAddOnGroup(
                stepCounter++,
                "Level Manis",
                "Pilih 1",
                sugarAddOns,
                true
              )}
            {iceAddOns.length > 0 &&
              renderAddOnGroup(
                stepCounter++,
                "Level Es",
                "Pilih 1",
                iceAddOns,
                true
              )}
            {toppingAddOns.length > 0 &&
              renderAddOnGroup(
                stepCounter++,
                "Ekstra Topping",
                "Bisa pilih lebih dari 1",
                toppingAddOns,
                false
              )}
          </>
        ) : (
          <div className="py-10 text-center text-ink-muted text-xs font-medium bg-surface-card rounded-2xl border border-border-warm">
            Tidak ada opsi varian tambahan aktif untuk menu ini.
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="px-5 py-4 bg-surface-card border-t border-border-warm flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 shrink-0">
        <div>
          <span className="text-[10.5px] text-ink-muted font-medium block">
            Subtotal Item
          </span>
          <span className="font-heading text-lg font-extrabold text-brand-600 dark:text-brand-400 tabular-nums">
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
            className="h-10 text-xs font-semibold rounded-xl border-border-warm text-ink-secondary hover:text-ink-primary cursor-pointer"
          >
            Tanpa Varian
          </Button>
          <Button
            type="button"
            onClick={() => {
              onConfirm(menuItem, selectedAddOns);
              onClose();
            }}
            className="h-10 px-5 bg-brand-500 hover:bg-brand-600 text-white font-bold text-xs rounded-xl cursor-pointer shadow-[0_6px_16px_rgba(200,67,27,0.28)]"
          >
            Tambahkan ke Struk
          </Button>
        </div>
      </div>
    </>
  );

  if (isMobile) {
    return (
      <Sheet open={isOpen} onOpenChange={(open) => !open && onClose()}>
        <SheetContent
          side="bottom"
          onPointerDownOutside={(e) => e.preventDefault()}
          onInteractOutside={(e) => e.preventDefault()}
          className="h-[88vh] max-h-[88vh] p-0 flex flex-col bg-surface-card border-border-warm shadow-ambient-lg rounded-t-3xl overflow-hidden"
        >
          <div className="w-12 h-1.5 bg-border-warm rounded-full mx-auto my-2 shrink-0" />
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
        className="w-[94vw] sm:max-w-xl max-h-[90vh] p-0 overflow-hidden bg-surface-card border-border-warm shadow-ambient-lg rounded-3xl flex flex-col"
      >
        <DialogHeader className="sr-only">
          <DialogTitle>{menuItem.name} - Pilihan Tambahan</DialogTitle>
        </DialogHeader>
        {modalInnerContent}
      </DialogContent>
    </Dialog>
  );
}
