import { useState, useEffect } from "react";
import { MenuItem } from "@/types";
import { useCartStore } from "@/store/cart-store";
import { getStoredCategories, subscribePOSSync, sortCategories, getCategorySortRank } from "@/lib/data-service";
import CategoryManagementModal from "@/app/menu/components/CategoryManagementModal";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import {
  Search,
  Plus,
  ArrowDownAZ,
  ArrowUp10,
  Edit2,
  Settings2,
  Power,
  CheckCircle2,
  XCircle,
} from "lucide-react";

interface MenuGridProps {
  items: MenuItem[];
  onSelectItem?: (item: MenuItem) => void;
  onEditItem?: (item: MenuItem) => void;
  onAddNewItem?: () => void;
  onToggleItemActive?: (item: MenuItem) => void;
}

const CATEGORY_ICONS: Record<string, string> = {
  "Menu Ayam Nyamleng": "🍗",
  "Menu Ikan Nyamleng": "🐟",
  "Menu Minuman": "🥤",
  "Menu Alacarte": "🍱",
  "Cemilan & Snack": "🍟",
  "Paket Hemat": "📦",
  Dessert: "🍰",
  Makanan: "🍽️",
  Minuman: "🥤",
  Cemilan: "🍟",
};

export default function MenuGrid({
  items,
  onSelectItem,
  onEditItem,
  onAddNewItem,
  onToggleItemActive,
}: MenuGridProps) {
  const [activeCategory, setActiveCategory] = useState<string>("Semua");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [sortBy, setSortBy] = useState<"default" | "name_asc" | "price_low">("default");
  const [stockFilter, setStockFilter] = useState<"available" | "all" | "unavailable">("available");
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState<boolean>(false);
  const [storedCategories, setStoredCategories] = useState<string[]>(() => getStoredCategories());
  const addItem = useCartStore((state) => state.addItem);

  useEffect(() => {
    setStoredCategories(getStoredCategories());
    const unsubscribe = subscribePOSSync((type) => {
      if (type === "CATEGORY_UPDATED" || type === "MENU_UPDATED") {
        setStoredCategories(getStoredCategories());
      }
    });
    return unsubscribe;
  }, []);

  const handleCardClick = (item: MenuItem) => {
    if (item.isActive === false) {
      if (onToggleItemActive) onToggleItemActive(item);
      return;
    }
    if (onSelectItem) {
      onSelectItem(item);
    } else {
      addItem(item);
    }
  };

  // Merge stored categories with any category found in current items and sort hierarchically
  const presentCategories = Array.from(new Set(items.map((i) => i.category || "Menu Alacarte"))).filter(Boolean);
  const distinctCategories = Array.from(new Set([...storedCategories, ...presentCategories]));
  const sortedDistinctCategories = sortCategories(distinctCategories);
  const categories = ["Semua", ...sortedDistinctCategories];

  // Filter items
  let filteredItems = items.filter((item) => {
    const matchesCategory =
      activeCategory === "Semua" || item.category === activeCategory;
    const matchesSearch =
      item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.description && item.description.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (item.category && item.category.toLowerCase().includes(searchQuery.toLowerCase()));

    const isItemActive = item.isActive !== false;
    const matchesStock =
      stockFilter === "all" ||
      (stockFilter === "available" && isItemActive) ||
      (stockFilter === "unavailable" && !isItemActive);

    return matchesCategory && matchesSearch && matchesStock;
  });

  // Sort items
  if (sortBy === "name_asc") {
    filteredItems.sort((a, b) => a.name.localeCompare(b.name));
  } else if (sortBy === "price_low") {
    filteredItems.sort((a, b) => a.price - b.price);
  }

  // Group items by category for "Semua" view
  const groupedByCategory: Record<string, MenuItem[]> = {};
  filteredItems.forEach((item) => {
    const cat = item.category || "Menu Alacarte";
    if (!groupedByCategory[cat]) groupedByCategory[cat] = [];
    groupedByCategory[cat].push(item);
  });

  const availableCount = items.filter((m) => m.isActive !== false).length;
  const unavailableCount = items.filter((m) => m.isActive === false).length;

  return (
    <div className="flex flex-col h-full gap-2.5 min-h-0">
      {/* Search & Category Filter Header Bar - Ultra Compact */}
      <div className="bg-card p-2.5 sm:p-3 rounded-2xl border border-border shadow-xs flex flex-col sm:flex-row items-center justify-between gap-2.5 shrink-0 transition-colors">
        {/* Search & Sort Input Controls */}
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-56">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground z-10" />
            <Input
              type="text"
              placeholder="Cari menu makanan, minuman..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-8.5 h-8 text-xs bg-background border-input font-medium rounded-xl"
            />
          </div>

          {/* Quick Sort Dropdown Button */}
          <div className="flex items-center gap-1 bg-muted/60 p-0.5 rounded-xl border border-border shrink-0">
            <button
              type="button"
              title="Urutkan A-Z"
              onClick={() => setSortBy(sortBy === "name_asc" ? "default" : "name_asc")}
              className={`p-1.5 rounded-lg text-xs transition-all cursor-pointer ${
                sortBy === "name_asc" ? "bg-primary text-primary-foreground font-bold" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <ArrowDownAZ className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              title="Harga Termurah"
              onClick={() => setSortBy(sortBy === "price_low" ? "default" : "price_low")}
              className={`p-1.5 rounded-lg text-xs transition-all cursor-pointer ${
                sortBy === "price_low" ? "bg-primary text-primary-foreground font-bold" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <ArrowUp10 className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Quick Stock Filter Selector */}
          <div className="flex items-center gap-1 bg-muted/60 p-0.5 rounded-xl border border-border shrink-0">
            <button
              type="button"
              onClick={() => setStockFilter("available")}
              className={`px-2 py-1 rounded-lg text-[10.5px] font-bold transition-all cursor-pointer ${
                stockFilter === "available"
                  ? "bg-emerald-500 text-slate-950 font-black shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
              title="Tampilkan hanya menu yang aktif & tersedia"
            >
              Tersedia ({availableCount})
            </button>
            <button
              type="button"
              onClick={() => setStockFilter("all")}
              className={`px-2 py-1 rounded-lg text-[10.5px] font-bold transition-all cursor-pointer ${
                stockFilter === "all"
                  ? "bg-background text-foreground shadow-xs font-black"
                  : "text-muted-foreground hover:text-foreground"
              }`}
              title="Tampilkan semua menu"
            >
              Semua ({items.length})
            </button>
            {unavailableCount > 0 && (
              <button
                type="button"
                onClick={() => setStockFilter("unavailable")}
                className={`px-2 py-1 rounded-lg text-[10.5px] font-bold transition-all cursor-pointer ${
                  stockFilter === "unavailable"
                    ? "bg-rose-500 text-white font-black shadow-xs"
                    : "text-rose-500/80 hover:text-rose-500"
                }`}
                title="Tampilkan menu yang dinonaktifkan / habis"
              >
                Habis ({unavailableCount})
              </button>
            )}
          </div>
        </div>

        {/* Action Buttons: Add Item & Manage Containers */}
        <div className="flex items-center gap-1.5 w-full sm:w-auto justify-end">
          {onAddNewItem && (
            <Button
              type="button"
              size="xs"
              onClick={onAddNewItem}
              className="gap-1 h-8 px-2.5 rounded-xl font-extrabold text-xs bg-primary hover:bg-primary/90 text-primary-foreground shadow-xs cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 stroke-[3]" />
              <span className="hidden sm:inline">Tambah Menu</span>
              <span className="sm:hidden">Tambah</span>
            </Button>
          )}

          <button
            type="button"
            onClick={() => setIsCategoryModalOpen(true)}
            className="p-1.5 rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted/80 border border-border transition-all cursor-pointer shrink-0"
            title="Kelola Wadah &amp; Kategori"
          >
            <Settings2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Dynamic Category Filter Pills with Smooth ScrollArea */}
      <ScrollArea className="w-full shrink-0 pb-1">
        <div className="flex items-center gap-1.5 py-0.5">
          {categories.map((category) => {
            const isSelected = activeCategory === category;
            const count =
              category === "Semua"
                ? items.length
                : items.filter((i) => i.category === category).length;

            return (
              <Button
                key={category}
                type="button"
                variant={isSelected ? "default" : "outline"}
                size="sm"
                onClick={() => setActiveCategory(category)}
                className={`h-8 px-3 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer gap-1.5 ${
                  isSelected
                    ? "shadow-xs font-extrabold"
                    : "bg-card hover:bg-muted text-muted-foreground hover:text-foreground"
                }`}
              >
                <span>{CATEGORY_ICONS[category] || "🍽️"}</span>
                <span>{category}</span>
                <span className="text-[10px] opacity-75 font-mono">({count})</span>
              </Button>
            );
          })}
        </div>
        <ScrollBar orientation="horizontal" className="h-1.5" />
      </ScrollArea>

      {/* Main Menu Grid / Container Section View */}
      <div className="flex-1 min-h-0 overflow-y-auto space-y-4 pr-1">
        {filteredItems.length === 0 ? (
          <div className="h-48 flex flex-col items-center justify-center text-muted-foreground bg-card rounded-2xl border border-border text-center p-4">
            <span className="text-3xl mb-2">🍽️</span>
            <p className="text-xs font-bold text-foreground">Tidak ada menu yang ditemukan</p>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              Coba ganti filter pencarian atau pilih kategori lain.
            </p>
          </div>
        ) : activeCategory === "Semua" ? (
          // Categorized Containers View (Structured sections sorted hierarchically by category rank)
          Object.keys(groupedByCategory)
            .sort((a, b) => getCategorySortRank(a) - getCategorySortRank(b) || a.localeCompare(b))
            .map((catName) => (
            <div key={catName} className="space-y-2">
              {/* Container Section Header */}
              <div className="flex items-center justify-between px-1 border-b border-border/60 pb-1">
                <div className="flex items-center gap-2">
                  <span className="text-base">{CATEGORY_ICONS[catName] || "🍽️"}</span>
                  <h2 className="text-xs sm:text-sm font-black text-foreground tracking-wide">
                    {catName}
                  </h2>
                  <Badge variant="outline" className="text-[10px] font-bold bg-primary/10 text-primary border-primary/20">
                    {groupedByCategory[catName].length} Menu
                  </Badge>
                </div>
              </div>

              {/* Cards in this container */}
              <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 gap-2.5 sm:gap-3">
                {groupedByCategory[catName].map((item) => (
                  <MenuCard
                    key={item.id}
                    item={item}
                    onAdd={() => handleCardClick(item)}
                    onEdit={onEditItem ? () => onEditItem(item) : undefined}
                    onToggleActive={onToggleItemActive ? () => onToggleItemActive(item) : undefined}
                  />
                ))}
              </div>
            </div>
          ))
        ) : (
          // Single Selected Container View
          <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 gap-2.5 sm:gap-3 pb-3">
            {filteredItems.map((item) => (
              <MenuCard
                key={item.id}
                item={item}
                onAdd={() => handleCardClick(item)}
                onEdit={onEditItem ? () => onEditItem(item) : undefined}
                onToggleActive={onToggleItemActive ? () => onToggleItemActive(item) : undefined}
              />
            ))}
          </div>
        )}
      </div>

      {/* Category / Wadah Management Modal */}
      <CategoryManagementModal
        isOpen={isCategoryModalOpen}
        onClose={() => {
          setIsCategoryModalOpen(false);
          setStoredCategories(getStoredCategories());
        }}
        menuItems={items}
        onCategoriesChange={(newCats) => {
          setStoredCategories(newCats);
        }}
      />
    </div>
  );
}

function MenuCard({
  item,
  onAdd,
  onEdit,
  onToggleActive,
}: {
  item: MenuItem;
  onAdd: () => void;
  onEdit?: () => void;
  onToggleActive?: () => void;
}) {
  const isAvailable = item.isActive !== false;

  return (
    <Card
      onClick={() => {
        if (!isAvailable && onToggleActive) {
          onToggleActive();
        } else {
          onAdd();
        }
      }}
      className={`group rounded-2xl border flex flex-col justify-between hover:shadow-lg transition-all duration-200 cursor-pointer relative overflow-hidden active:scale-[0.98] select-none p-0 bg-card ${
        isAvailable
          ? "border-border hover:border-primary/60 hover:ring-1 hover:ring-primary/30"
          : "border-rose-500/30 bg-muted/40 opacity-75"
      }`}
    >
      {/* Out of Stock Overlay Badge */}
      {!isAvailable && (
        <div className="absolute top-2 left-2 z-20 bg-rose-600 text-white font-black text-[9px] px-2 py-0.5 rounded-full shadow-md uppercase tracking-wider flex items-center gap-1">
          <span className="w-1.5 h-1.5 rounded-full bg-white animate-ping" />
          Habis
        </div>
      )}

      {/* Menu Image or Placeholder */}
      {item.imageUrl ? (
        <div className="w-full h-24 sm:h-28 overflow-hidden shrink-0 bg-muted relative">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={item.imageUrl}
            alt={item.name}
            className={`w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 ${
              !isAvailable ? "grayscale contrast-75" : ""
            }`}
          />
          {onEdit && (
            <button
              type="button"
              title="Edit menu"
              onClick={(e) => {
                e.stopPropagation();
                onEdit();
              }}
              className="absolute top-1.5 right-1.5 p-1 bg-black/60 hover:bg-black/80 text-white rounded-lg opacity-0 group-hover:opacity-100 transition-opacity z-10 cursor-pointer"
            >
              <Edit2 className="w-3 h-3" />
            </button>
          )}
        </div>
      ) : (
        <div className="w-full h-20 sm:h-22 bg-gradient-to-br from-primary/5 to-primary/10 flex items-center justify-center text-3xl shrink-0 border-b border-border group-hover:from-primary/15 transition-colors relative">
          {CATEGORY_ICONS[item.category] || "🍽️"}
          {onEdit && (
            <button
              type="button"
              title="Edit menu"
              onClick={(e) => {
                e.stopPropagation();
                onEdit();
              }}
              className="absolute top-1.5 right-1.5 p-1 bg-background/80 hover:bg-background text-foreground rounded-lg border border-border opacity-0 group-hover:opacity-100 transition-opacity z-10 cursor-pointer"
            >
              <Edit2 className="w-3 h-3" />
            </button>
          )}
        </div>
      )}

      {/* Card Body */}
      <CardContent className="p-2.5 sm:p-3 flex flex-col flex-1 justify-between gap-1.5">
        <div>
          {/* Category Badge */}
          <Badge
            variant="outline"
            className="text-[8.5px] sm:text-[9px] font-extrabold uppercase tracking-widest text-primary bg-primary/10 border-primary/20 px-1.5 py-0.5 rounded-md w-fit block mb-1"
          >
            {item.category}
          </Badge>

          {/* Menu Name */}
          <h3 className="font-bold text-foreground text-xs sm:text-[13px] line-clamp-2 leading-tight group-hover:text-primary transition-colors">
            {item.name}
          </h3>

          {/* Menu Description */}
          {item.description && (
            <p className="text-[10px] text-muted-foreground line-clamp-1 mt-0.5">
              {item.description}
            </p>
          )}
        </div>

        {/* Price & Add / Activate Button */}
        <CardFooter className="p-0 pt-2 border-t border-border flex items-center justify-between gap-1">
          <div className="min-w-0">
            <span className="text-xs sm:text-[13px] font-black text-primary font-mono tracking-tight block truncate">
              Rp {item.price.toLocaleString("id-ID")}
            </span>
          </div>

          {isAvailable ? (
            <Button
              type="button"
              size="sm"
              onClick={(e) => {
                e.stopPropagation();
                onAdd();
              }}
              className="gap-1 font-black text-xs h-7.5 px-2.5 rounded-xl shadow-xs shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 stroke-[3]" />
              <span>Pilih</span>
            </Button>
          ) : (
            <Button
              type="button"
              size="sm"
              onClick={(e) => {
                e.stopPropagation();
                if (onToggleActive) onToggleActive();
              }}
              className="gap-1 font-extrabold text-[10.5px] h-7.5 px-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white shadow-xs shrink-0 cursor-pointer"
              title="Aktifkan kembali menu ini"
            >
              <Power className="w-3 h-3 stroke-[3]" />
              <span>Aktifkan</span>
            </Button>
          )}
        </CardFooter>
      </CardContent>
    </Card>
  );
}
