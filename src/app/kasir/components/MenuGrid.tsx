"use client";

import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { motion } from "framer-motion";
import { MenuItem } from "@/types";
import { useCartStore } from "@/store/cart-store";
import {
  getStoredCategories,
  subscribePOSSync,
  sortCategories,
  getCategorySortRank,
} from "@/lib/data-service";
import { CategoryIcon } from "@/lib/category-icons";
import CategoryManagementModal from "@/app/menu/components/CategoryManagementModal";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Search,
  Plus,
  Minus,
  ArrowDownAZ,
  ArrowUp10,
  Edit2,
  Settings2,
  Power,
  UtensilsCrossed,
  X,
  Sparkles,
  Volume2,
  SlidersHorizontal,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

interface MenuGridProps {
  items: MenuItem[];
  isLoading?: boolean;
  onSelectItem?: (item: MenuItem) => void;
  onEditItem?: (item: MenuItem) => void;
  onAddNewItem?: () => void;
  onOpenAddOnManagement?: () => void;
  onTestAudio?: () => void;
  onToggleItemActive?: (item: MenuItem) => void;
}

export default function MenuGrid({
  items,
  isLoading = false,
  onSelectItem,
  onEditItem,
  onAddNewItem,
  onOpenAddOnManagement,
  onTestAudio,
  onToggleItemActive,
}: MenuGridProps) {
  const [visibleCategory, setVisibleCategory] = useState<string>("Semua");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [sortBy, setSortBy] = useState<"default" | "name_asc" | "price_low">(
    "default"
  );
  const [stockFilter, setStockFilter] = useState<
    "available" | "all" | "unavailable"
  >("available");
  const [isCategoryModalOpen, setIsCategoryModalOpen] =
    useState<boolean>(false);
  const [storedCategories, setStoredCategories] = useState<string[]>([]);
  const [canScrollLeft, setCanScrollLeft] = useState<boolean>(false);
  const [canScrollRight, setCanScrollRight] = useState<boolean>(false);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const pillStripRef = useRef<HTMLDivElement>(null);
  const sectionRefs = useRef<Record<string, HTMLElement | null>>({});
  const pillRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const visibleCategoryRef = useRef<string>("Semua");
  const isProgrammaticScrollRef = useRef<boolean>(false);
  const scrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const addItem = useCartStore((state) => state.addItem);
  const decrementMenuItem = useCartStore((state) => state.decrementMenuItem);
  const cartItems = useCartStore((state) => state.items);

  // Live quantity map per MenuItem ID for instant badge & inline stepper on cards
  const qtyByMenuId = useMemo(() => {
    const map: Record<string, number> = {};
    cartItems.forEach((ci) => {
      const id = ci.menuItem.id;
      map[id] = (map[id] || 0) + ci.qty;
    });
    return map;
  }, [cartItems]);

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      setStoredCategories(getStoredCategories());
    });
    const unsubscribe = subscribePOSSync((type) => {
      if (type === "CATEGORY_UPDATED" || type === "MENU_UPDATED") {
        setStoredCategories(getStoredCategories());
      }
    });
    return () => {
      cancelAnimationFrame(id);
      unsubscribe();
    };
  }, []);

  // Keyboard shortcut: "/" to focus search, "Escape" to clear
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);

      if (e.key === "/" && !isTyping) {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (
        e.key === "Escape" &&
        document.activeElement === searchInputRef.current
      ) {
        setSearchQuery("");
        searchInputRef.current?.blur();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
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

  const presentCategories = Array.from(
    new Set(items.map((i) => i.category || "Menu Alacarte"))
  ).filter(Boolean);
  const distinctCategories = Array.from(
    new Set([...storedCategories, ...presentCategories])
  );
  const sortedDistinctCategories = sortCategories(distinctCategories);
  const categories = ["Semua", ...sortedDistinctCategories];

  // Keep all matching categories rendered in scrollable feed for true Scroll-Spy
  const filteredItems = useMemo(() => {
    let list = items.filter((item) => {
      const matchesSearch =
        item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (item.description &&
          item.description.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (item.category &&
          item.category.toLowerCase().includes(searchQuery.toLowerCase()));

      const isItemActive = item.isActive !== false;
      const matchesStock =
        stockFilter === "all" ||
        (stockFilter === "available" && isItemActive) ||
        (stockFilter === "unavailable" && !isItemActive);

      return matchesSearch && matchesStock;
    });

    if (sortBy === "name_asc") {
      list = [...list].sort((a, b) => a.name.localeCompare(b.name));
    } else if (sortBy === "price_low") {
      list = [...list].sort((a, b) => a.price - b.price);
    }

    return list;
  }, [items, searchQuery, stockFilter, sortBy]);

  const groupedByCategory = useMemo(() => {
    const grouped: Record<string, MenuItem[]> = {};
    filteredItems.forEach((item) => {
      const cat = item.category || "Menu Alacarte";
      if (!grouped[cat]) grouped[cat] = [];
      grouped[cat].push(item);
    });
    return grouped;
  }, [filteredItems]);

  const orderedVisibleCategories = useMemo(
    () =>
      Object.keys(groupedByCategory).sort(
        (a, b) =>
          getCategorySortRank(a) - getCategorySortRank(b) || a.localeCompare(b)
      ),
    [groupedByCategory]
  );

  const updateActiveCategory = useCallback((nextCat: string) => {
    if (visibleCategoryRef.current !== nextCat) {
      visibleCategoryRef.current = nextCat;
      setVisibleCategory(nextCat);
    }
  }, []);

  // Update horizontal arrow visibility on pill strip
  const syncPillStripArrows = useCallback(() => {
    const strip = pillStripRef.current;
    if (!strip) return;
    setCanScrollLeft(strip.scrollLeft > 8);
    setCanScrollRight(
      strip.scrollLeft + strip.clientWidth < strip.scrollWidth - 8
    );
  }, []);

  useEffect(() => {
    const strip = pillStripRef.current;
    if (!strip) return;
    const id = requestAnimationFrame(syncPillStripArrows);
    strip.addEventListener("scroll", syncPillStripArrows, { passive: true });
    window.addEventListener("resize", syncPillStripArrows);
    return () => {
      cancelAnimationFrame(id);
      strip.removeEventListener("scroll", syncPillStripArrows);
      window.removeEventListener("resize", syncPillStripArrows);
    };
  }, [syncPillStripArrows, orderedVisibleCategories.length]);

  // Zero-jank horizontal auto-center (never interferes with vertical scroll!)
  useEffect(() => {
    const strip = pillStripRef.current;
    const pill = pillRefs.current[visibleCategory];
    if (!strip || !pill) return;

    const targetLeft =
      pill.offsetLeft - strip.clientWidth / 2 + pill.offsetWidth / 2;
    strip.scrollTo({
      left: Math.max(0, targetLeft),
      behavior: "smooth",
    });
  }, [visibleCategory]);

  // Unified Dual Scroll-Spy Engine (Desktop inner container + Mobile/Tablet window scroll)
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;

    let rafId = 0;

    const evaluateScrollSpy = () => {
      if (isProgrammaticScrollRef.current) return;
      if (orderedVisibleCategories.length === 0) return;

      const isInnerScroll =
        container.scrollHeight > container.clientHeight + 12;

      if (isInnerScroll) {
        const scrollTop = container.scrollTop;
        const atBottom =
          scrollTop + container.clientHeight >= container.scrollHeight - 24;

        if (scrollTop <= 14) {
          updateActiveCategory("Semua");
          return;
        }
        if (atBottom) {
          updateActiveCategory(
            orderedVisibleCategories[orderedVisibleCategories.length - 1]
          );
          return;
        }

        const containerRect = container.getBoundingClientRect();
        // Focal reading line at ~22% from top of visible catalog pane
        const focalY =
          containerRect.top +
          Math.min(140, Math.max(78, containerRect.height * 0.22));

        let activeCat = orderedVisibleCategories[0];
        for (const catName of orderedVisibleCategories) {
          const el = sectionRefs.current[catName];
          if (!el) continue;
          if (el.getBoundingClientRect().top <= focalY) {
            activeCat = catName;
          } else {
            break;
          }
        }
        updateActiveCategory(activeCat);
      } else {
        // Mobile / Tablet: page scrolls via window
        const scrollY = window.scrollY;
        const atBottom =
          scrollY + window.innerHeight >=
          document.documentElement.scrollHeight - 36;

        if (scrollY <= 24) {
          updateActiveCategory("Semua");
          return;
        }
        if (atBottom) {
          updateActiveCategory(
            orderedVisibleCategories[orderedVisibleCategories.length - 1]
          );
          return;
        }

        // Focal line below Topbar (56px) + Sticky Category Strip (~48px) + buffer
        const focalY = 175;
        let activeCat = orderedVisibleCategories[0];
        for (const catName of orderedVisibleCategories) {
          const el = sectionRefs.current[catName];
          if (!el) continue;
          if (el.getBoundingClientRect().top <= focalY) {
            activeCat = catName;
          } else {
            break;
          }
        }
        updateActiveCategory(activeCat);
      }
    };

    const onScroll = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(evaluateScrollSpy);
    };

    container.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });

    return () => {
      cancelAnimationFrame(rafId);
      container.removeEventListener("scroll", onScroll);
      window.removeEventListener("scroll", onScroll);
    };
  }, [orderedVisibleCategories, updateActiveCategory]);

  // Smooth jump to category section with scrollend-safe lock
  const handleSelectCategoryPill = (cat: string) => {
    updateActiveCategory(cat);
    const container = scrollContainerRef.current;
    if (!container) return;

    const isInnerScroll = container.scrollHeight > container.clientHeight + 12;

    isProgrammaticScrollRef.current = true;
    if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current);

    const releaseLock = () => {
      isProgrammaticScrollRef.current = false;
      if (scrollTimerRef.current) {
        clearTimeout(scrollTimerRef.current);
        scrollTimerRef.current = null;
      }
    };

    const scrollTarget: EventTarget = isInnerScroll ? container : window;
    scrollTarget.addEventListener("scrollend", releaseLock, { once: true });
    scrollTimerRef.current = setTimeout(releaseLock, 750);

    if (cat === "Semua") {
      if (isInnerScroll) {
        container.scrollTo({ top: 0, behavior: "smooth" });
      } else {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
      return;
    }

    const targetEl = sectionRefs.current[cat];
    if (!targetEl) return;

    if (isInnerScroll) {
      const containerTop = container.getBoundingClientRect().top;
      const targetTop = targetEl.getBoundingClientRect().top;
      const offset = container.scrollTop + (targetTop - containerTop) - 8;
      container.scrollTo({ top: Math.max(0, offset), behavior: "smooth" });
    } else {
      const targetWindowY =
        window.scrollY + targetEl.getBoundingClientRect().top - 118;
      window.scrollTo({
        top: Math.max(0, targetWindowY),
        behavior: "smooth",
      });
    }
  };

  const scrollPillStripBy = (delta: number) => {
    pillStripRef.current?.scrollBy({ left: delta, behavior: "smooth" });
  };

  const availableCount = items.filter((m) => m.isActive !== false).length;
  const unavailableCount = items.filter((m) => m.isActive === false).length;

  return (
    <div className="flex flex-col h-full gap-2.5 min-h-0">
      {/* Disciplined Enterprise Toolbar: Search + Stock Filter + Sort + Consolidated "Kelola" Dropdown + Primary CTA */}
      <div className="bg-surface-card p-2.5 rounded-2xl border border-border-warm shadow-soft-card flex flex-col sm:flex-row sm:items-center justify-between gap-2 shrink-0">
        {/* Row 1 on Mobile / Left on Desktop: Search + Mobile Quick Actions */}
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <div className="relative flex-1 sm:max-w-[300px]">
            <Search
              className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-muted pointer-events-none"
              strokeWidth={1.85}
            />
            <Input
              ref={searchInputRef}
              type="text"
              placeholder="Cari menu, minuman, paket..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 pr-8 h-9 text-xs bg-surface-canvas border-border-warm focus:border-brand-400 focus:bg-surface-card font-medium rounded-xl transition-colors"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink-primary cursor-pointer"
                title="Bersihkan pencarian"
              >
                <X className="w-3.5 h-3.5" strokeWidth={2} />
              </button>
            ) : (
              <kbd className="hidden sm:inline-flex items-center justify-center absolute right-2.5 top-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded-md bg-surface-card border border-border-warm text-[10px] font-mono text-ink-muted pointer-events-none">
                /
              </kbd>
            )}
          </div>

          {/* Mobile-only compact utility + add buttons right beside search */}
          <div className="flex sm:hidden items-center gap-1.5 shrink-0">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="h-9 w-9 flex items-center justify-center rounded-xl bg-surface-muted text-ink-secondary border border-border-warm cursor-pointer"
                  title="Kelola & Utilitas"
                >
                  <SlidersHorizontal className="w-4 h-4" strokeWidth={1.85} />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                className="w-52 rounded-2xl bg-surface-card border-border-warm shadow-ambient"
              >
                <DropdownMenuLabel className="text-[11px] text-ink-muted font-semibold">
                  Utilitas Katalog POS
                </DropdownMenuLabel>
                <DropdownMenuSeparator className="bg-border-warm" />
                {onOpenAddOnManagement && (
                  <DropdownMenuItem
                    onClick={onOpenAddOnManagement}
                    className="text-xs font-medium gap-2 rounded-xl cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-gold-500" />
                    Kelola Add-On &amp; Varian
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem
                  onClick={() => setIsCategoryModalOpen(true)}
                  className="text-xs font-medium gap-2 rounded-xl cursor-pointer"
                >
                  <Settings2 className="w-3.5 h-3.5 text-ink-secondary" />
                  Atur Wadah Kategori
                </DropdownMenuItem>
                {onTestAudio && (
                  <DropdownMenuItem
                    onClick={onTestAudio}
                    className="text-xs font-medium gap-2 rounded-xl cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5 text-forest-600" />
                    Tes Audio Notifikasi
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>

            {onAddNewItem && (
              <button
                type="button"
                onClick={onAddNewItem}
                className="h-9 w-9 flex items-center justify-center rounded-xl bg-[#181412] dark:bg-brand-500 text-white shadow-xs cursor-pointer"
                title="Tambah Menu Baru"
              >
                <Plus className="w-4 h-4" strokeWidth={2.2} />
              </button>
            )}
          </div>
        </div>

        {/* Row 2 on Mobile / Right on Desktop: Stock Filter + Sort + Desktop Kelola & +Menu */}
        <div className="flex items-center justify-between sm:justify-end gap-1.5">
          {/* Stock Filter Pill */}
          <div className="flex items-center bg-surface-muted p-0.5 rounded-xl border border-border-warm">
            <button
              type="button"
              onClick={() => setStockFilter("available")}
              className={`px-2.5 py-1 rounded-[10px] text-[11px] font-semibold transition-all cursor-pointer tabular-nums ${
                stockFilter === "available"
                  ? "bg-surface-card text-forest-600 dark:text-forest-200 shadow-xs"
                  : "text-ink-secondary hover:text-ink-primary"
              }`}
            >
              Tersedia ({availableCount})
            </button>
            <button
              type="button"
              onClick={() => setStockFilter("all")}
              className={`px-2.5 py-1 rounded-[10px] text-[11px] font-semibold transition-all cursor-pointer tabular-nums ${
                stockFilter === "all"
                  ? "bg-surface-card text-ink-primary shadow-xs"
                  : "text-ink-secondary hover:text-ink-primary"
              }`}
            >
              Semua ({items.length})
            </button>
            {unavailableCount > 0 && (
              <button
                type="button"
                onClick={() => setStockFilter("unavailable")}
                className={`px-2.5 py-1 rounded-[10px] text-[11px] font-semibold transition-all cursor-pointer tabular-nums ${
                  stockFilter === "unavailable"
                    ? "bg-rose-600 text-white shadow-xs"
                    : "text-rose-600 hover:text-rose-700"
                }`}
              >
                Habis ({unavailableCount})
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {/* Sort */}
            <div className="flex items-center bg-surface-muted p-0.5 rounded-xl border border-border-warm">
              <button
                type="button"
                title="Urutkan A–Z"
                onClick={() =>
                  setSortBy(sortBy === "name_asc" ? "default" : "name_asc")
                }
                className={`p-1.5 rounded-[10px] transition-all cursor-pointer ${
                  sortBy === "name_asc"
                    ? "bg-[#181412] text-white dark:bg-brand-500"
                    : "text-ink-secondary hover:text-ink-primary"
                }`}
              >
                <ArrowDownAZ className="w-3.5 h-3.5" strokeWidth={1.85} />
              </button>
              <button
                type="button"
                title="Urutkan Harga Termurah"
                onClick={() =>
                  setSortBy(sortBy === "price_low" ? "default" : "price_low")
                }
                className={`p-1.5 rounded-[10px] transition-all cursor-pointer ${
                  sortBy === "price_low"
                    ? "bg-[#181412] text-white dark:bg-brand-500"
                    : "text-ink-secondary hover:text-ink-primary"
                }`}
              >
                <ArrowUp10 className="w-3.5 h-3.5" strokeWidth={1.85} />
              </button>
            </div>

            {/* Consolidated Enterprise "Kelola" Dropdown (Desktop/Tablet) */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="hidden sm:inline-flex h-8 px-2.5 rounded-xl bg-surface-muted hover:bg-surface-subtle text-ink-secondary hover:text-ink-primary border border-border-warm text-[11px] font-semibold items-center gap-1.5 transition-colors cursor-pointer"
                  title="Pengaturan Katalog, Add-On & Audio"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" strokeWidth={1.85} />
                  <span className="hidden xl:inline">Kelola</span>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                className="w-56 rounded-2xl bg-surface-card border-border-warm shadow-ambient"
              >
                <DropdownMenuLabel className="text-[11px] text-ink-muted font-semibold">
                  Utilitas Katalog POS
                </DropdownMenuLabel>
                <DropdownMenuSeparator className="bg-border-warm" />
                {onOpenAddOnManagement && (
                  <DropdownMenuItem
                    onClick={onOpenAddOnManagement}
                    className="text-xs font-medium gap-2 rounded-xl cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-gold-500" />
                    Kelola Add-On &amp; Varian
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem
                  onClick={() => setIsCategoryModalOpen(true)}
                  className="text-xs font-medium gap-2 rounded-xl cursor-pointer"
                >
                  <Settings2 className="w-3.5 h-3.5 text-ink-secondary" />
                  Atur Wadah Kategori
                </DropdownMenuItem>
                {onTestAudio && (
                  <DropdownMenuItem
                    onClick={onTestAudio}
                    className="text-xs font-medium gap-2 rounded-xl cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5 text-forest-600" />
                    Tes &amp; Aktifkan Audio Order
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>

            {onAddNewItem && (
              <button
                type="button"
                onClick={onAddNewItem}
                className="hidden sm:inline-flex h-8 px-3 rounded-xl bg-[#181412] hover:bg-[#2E2723] dark:bg-brand-500 dark:hover:bg-brand-600 text-white text-[11px] font-semibold items-center gap-1 transition-colors cursor-pointer shadow-xs"
                title="Tambah Menu Baru"
              >
                <Plus className="w-3.5 h-3.5" strokeWidth={2.2} />
                <span>Menu</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Sticky Category Bar (Sticky on Mobile under Topbar + Pinned on Desktop) with Scroll-Spy & Smooth Controls */}
      <div className="sticky top-[56px] lg:static z-20 shrink-0 -mx-3 px-3 sm:mx-0 sm:px-0 py-1.5 lg:py-0.5 bg-surface-canvas/95 lg:bg-transparent backdrop-blur-md lg:backdrop-blur-none border-b border-border-warm/60 lg:border-none">
        <div className="relative group/catbar flex items-center">
          {canScrollLeft && (
            <button
              type="button"
              onClick={() => scrollPillStripBy(-220)}
              className="hidden sm:flex absolute left-0 z-20 h-8 w-7 items-center justify-center rounded-xl bg-surface-card/95 border border-border-warm shadow-sm text-ink-primary hover:bg-surface-muted cursor-pointer"
              aria-label="Geser kategori ke kiri"
            >
              <ChevronLeft className="w-4 h-4" strokeWidth={2.1} />
            </button>
          )}

          <div
            ref={pillStripRef}
            className="overflow-x-auto no-scrollbar w-full scroll-smooth"
          >
            <div className="flex items-center gap-1.5 w-max px-0.5">
              {categories.map((category) => {
                const isSelected = visibleCategory === category;
                const count =
                  category === "Semua"
                    ? filteredItems.length
                    : groupedByCategory[category]?.length || 0;

                if (category !== "Semua" && count === 0) return null;

                return (
                  <button
                    key={category}
                    ref={(el) => {
                      pillRefs.current[category] = el;
                    }}
                    type="button"
                    onClick={() => handleSelectCategoryPill(category)}
                    className={`relative h-8 px-3 rounded-xl text-xs font-semibold transition-colors shrink-0 cursor-pointer flex items-center gap-1.5 select-none ${
                      isSelected
                        ? "text-white"
                        : "bg-surface-card hover:bg-surface-subtle text-ink-secondary hover:text-ink-primary border border-border-warm shadow-xs"
                    }`}
                  >
                    {isSelected && (
                      <motion.span
                        layoutId="pos-category-pill"
                        transition={{
                          type: "spring",
                          stiffness: 520,
                          damping: 38,
                        }}
                        className="absolute inset-0 rounded-xl bg-[#181412] dark:bg-brand-500 shadow-xs"
                      />
                    )}
                    <CategoryIcon
                      category={category}
                      className="w-3.5 h-3.5 relative z-10 shrink-0"
                      strokeWidth={1.85}
                    />
                    <span className="relative z-10 whitespace-nowrap">
                      {category}
                    </span>
                    <span
                      className={`relative z-10 text-[10px] tabular-nums ${
                        isSelected ? "text-white/75" : "text-ink-muted"
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {canScrollRight && (
            <button
              type="button"
              onClick={() => scrollPillStripBy(220)}
              className="hidden sm:flex absolute right-0 z-20 h-8 w-7 items-center justify-center rounded-xl bg-surface-card/95 border border-border-warm shadow-sm text-ink-primary hover:bg-surface-muted cursor-pointer"
              aria-label="Geser kategori ke kanan"
            >
              <ChevronRight className="w-4 h-4" strokeWidth={2.1} />
            </button>
          )}
        </div>
      </div>

      {/* Independent Scroll Catalog Container — @container for true width-aware grid columns */}
      <div
        ref={scrollContainerRef}
        className="@container flex-1 min-h-0 lg:overflow-y-auto space-y-5 lg:pr-1.5 pb-28 lg:pb-24"
      >
        {isLoading && items.length === 0 ? (
          <div className="grid grid-cols-2 @[520px]:grid-cols-3 @[820px]:grid-cols-4 @[1100px]:grid-cols-5 gap-2.5 sm:gap-3">
            {Array.from({ length: 8 }).map((_, idx) => (
              <div
                key={idx}
                className="rounded-2xl bg-surface-card border border-border-warm overflow-hidden"
              >
                <div className="aspect-[4/3] w-full skeleton-shimmer" />
                <div className="p-3 space-y-2">
                  <div className="h-3 w-1/2 rounded-md skeleton-shimmer" />
                  <div className="h-4 w-4/5 rounded-md skeleton-shimmer" />
                  <div className="flex justify-between items-center pt-2">
                    <div className="h-4 w-20 rounded-md skeleton-shimmer" />
                    <div className="h-7 w-16 rounded-xl skeleton-shimmer" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="h-56 flex flex-col items-center justify-center bg-surface-card rounded-2xl border border-border-warm shadow-soft-card text-center p-6">
            <div className="w-12 h-12 rounded-2xl bg-surface-muted flex items-center justify-center text-ink-muted mb-3">
              <UtensilsCrossed className="w-6 h-6" strokeWidth={1.7} />
            </div>
            <p className="font-heading text-sm font-bold text-ink-primary">
              Menu tidak ditemukan
            </p>
            <p className="text-xs text-ink-muted mt-1 max-w-xs">
              Ubah kata kunci pencarian, filter stok, atau tambahkan menu baru.
            </p>
            {onAddNewItem && (
              <Button
                type="button"
                size="sm"
                onClick={onAddNewItem}
                className="mt-4 h-9 px-4 rounded-xl bg-brand-500 hover:bg-brand-600 text-white text-xs font-semibold gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" strokeWidth={2.2} />
                <span>Tambah Menu</span>
              </Button>
            )}
          </div>
        ) : (
          orderedVisibleCategories.map((catName) => (
            <section
              key={catName}
              ref={(el) => {
                sectionRefs.current[catName] = el;
              }}
              data-category={catName}
              className="space-y-2.5 scroll-mt-28 lg:scroll-mt-2"
            >
              <div className="flex items-center justify-between px-0.5 pb-1.5 border-b border-border-warm">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-lg bg-brand-50 dark:bg-brand-500/15 text-brand-500 flex items-center justify-center">
                    <CategoryIcon
                      category={catName}
                      className="w-3.5 h-3.5"
                      strokeWidth={2}
                    />
                  </div>
                  <h2 className="font-heading text-xs sm:text-[13px] font-bold text-ink-primary tracking-tight">
                    {catName}
                  </h2>
                  <span className="text-[11px] font-medium text-ink-muted tabular-nums">
                    ({groupedByCategory[catName].length})
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 @[520px]:grid-cols-3 @[820px]:grid-cols-4 @[1100px]:grid-cols-5 gap-2.5 sm:gap-3">
                {groupedByCategory[catName].map((item) => (
                  <MenuCard
                    key={item.id}
                    item={item}
                    qtyInCart={qtyByMenuId[item.id] || 0}
                    onAdd={() => handleCardClick(item)}
                    onDecrement={() => decrementMenuItem(item.id)}
                    onEdit={onEditItem ? () => onEditItem(item) : undefined}
                    onToggleActive={
                      onToggleItemActive
                        ? () => onToggleItemActive(item)
                        : undefined
                    }
                  />
                ))}
              </div>
            </section>
          ))
        )}
      </div>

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
  qtyInCart,
  onAdd,
  onDecrement,
  onEdit,
  onToggleActive,
}: {
  item: MenuItem;
  qtyInCart: number;
  onAdd: () => void;
  onDecrement: () => void;
  onEdit?: () => void;
  onToggleActive?: () => void;
}) {
  const isAvailable = item.isActive !== false;

  return (
    <div
      onClick={() => {
        if (!isAvailable && onToggleActive) {
          onToggleActive();
        } else {
          onAdd();
        }
      }}
      className={`@container group rounded-2xl border flex flex-col justify-between transition-all duration-200 cursor-pointer relative overflow-hidden active:scale-[0.985] select-none bg-surface-card shadow-soft-card ${
        !isAvailable
          ? "border-rose-200 dark:border-rose-900/40 opacity-75"
          : qtyInCart > 0
          ? "border-brand-400 ring-1 ring-brand-500/25 shadow-ambient"
          : "border-border-warm hover:border-brand-300 hover:shadow-ambient"
      }`}
    >
      {/* Out of Stock Badge */}
      {!isAvailable && (
        <div className="absolute top-2 left-2 z-20 bg-rose-600 text-white font-semibold text-[10px] px-2.5 py-0.5 rounded-full shadow-sm">
          Stok Habis
        </div>
      )}

      {/* Live Quantity-in-Cart Indicator */}
      {isAvailable && qtyInCart > 0 && (
        <div className="absolute top-2 left-2 z-20 bg-brand-500 text-white font-bold text-[10.5px] px-2 py-0.5 rounded-full shadow-md tabular-nums">
          {qtyInCart}x di struk
        </div>
      )}

      {/* Editorial 4:3 Food Photography — 100% aligned with Menu Digital V2 */}
      <div className="w-full aspect-[4/3] overflow-hidden shrink-0 bg-surface-muted relative">
        {item.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={item.imageUrl}
            alt={item.name}
            loading="lazy"
            decoding="async"
            className={`w-full h-full object-cover object-center group-hover:scale-[1.03] transition-transform duration-300 ease-out ${
              !isAvailable ? "grayscale contrast-75" : ""
            }`}
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-surface-muted to-surface-subtle flex items-center justify-center text-ink-muted">
            <CategoryIcon
              category={item.category}
              className="w-7 h-7 opacity-45"
              strokeWidth={1.6}
            />
          </div>
        )}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-black/20 to-transparent" />

        {onEdit && (
          <button
            type="button"
            title="Edit menu"
            onClick={(e) => {
              e.stopPropagation();
              onEdit();
            }}
            className="absolute top-2 right-2 p-1.5 bg-[#181412]/75 hover:bg-[#181412] text-white rounded-xl opacity-0 group-hover:opacity-100 transition-opacity z-10 cursor-pointer backdrop-blur-xs"
          >
            <Edit2 className="w-3.5 h-3.5" strokeWidth={1.85} />
          </button>
        )}
      </div>

      {/* Card Body — Compact, Scannable, Zero-Truncation Price Guarantee */}
      <div className="p-2.5 sm:p-3 flex flex-col flex-1 justify-between gap-2">
        <div>
          <span className="text-[9.5px] font-semibold uppercase tracking-[0.06em] text-ink-muted block truncate mb-0.5">
            {item.category}
          </span>
          <h3 className="font-heading font-bold text-ink-primary text-xs sm:text-[13px] line-clamp-2 leading-snug group-hover:text-brand-600 dark:group-hover:text-brand-400 transition-colors">
            {item.name}
          </h3>
        </div>

        <div className="pt-2 border-t border-border-warm flex items-center justify-between gap-1.5 min-w-0">
          <span className="font-heading text-[12.5px] @[185px]:text-[13.5px] font-bold text-ink-primary tabular-nums whitespace-nowrap shrink-0">
            Rp {item.price.toLocaleString("id-ID")}
          </span>

          {isAvailable ? (
            qtyInCart > 0 ? (
              /* Inline Quick Stepper (- qty +) — Compact so price NEVER clips */
              <div
                onClick={(e) => e.stopPropagation()}
                className="inline-flex items-center rounded-xl bg-brand-500 text-white shadow-xs overflow-hidden shrink-0 h-7"
              >
                <button
                  type="button"
                  onClick={onDecrement}
                  className="w-6 @[195px]:w-7 h-7 flex items-center justify-center hover:bg-brand-600 transition-colors cursor-pointer"
                  title="Kurangi 1 porsi"
                >
                  <Minus className="w-3 h-3" strokeWidth={2.4} />
                </button>
                <span className="min-w-[16px] text-center text-[11px] font-bold tabular-nums px-0.5">
                  {qtyInCart}
                </span>
                <button
                  type="button"
                  onClick={onAdd}
                  className="w-6 @[195px]:w-7 h-7 flex items-center justify-center hover:bg-brand-600 transition-colors cursor-pointer"
                  title="Tambah 1 porsi / pilih varian"
                >
                  <Plus className="w-3 h-3" strokeWidth={2.4} />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onAdd();
                }}
                className="inline-flex items-center justify-center gap-1 h-7 w-7 @[195px]:w-auto @[195px]:px-2.5 rounded-xl text-[11px] font-semibold border transition-all shrink-0 cursor-pointer bg-brand-50 text-brand-600 hover:bg-brand-500 hover:text-white border-brand-200/70 dark:bg-brand-500/15 dark:text-brand-300 dark:border-brand-500/30"
                title="Tambah ke struk"
              >
                <Plus className="w-3.5 h-3.5 @[195px]:w-3 @[195px]:h-3" strokeWidth={2.4} />
                <span className="hidden @[195px]:inline">Tambah</span>
              </button>
            )
          ) : (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (onToggleActive) onToggleActive();
              }}
              className="inline-flex items-center gap-1 h-7 px-2 @[195px]:px-2.5 rounded-xl text-[11px] font-semibold bg-forest-50 text-forest-600 hover:bg-forest-600 hover:text-white border border-forest-200 transition-all shrink-0 cursor-pointer"
              title="Aktifkan kembali menu"
            >
              <Power className="w-3 h-3" strokeWidth={2.2} />
              <span className="hidden @[195px]:inline">Aktifkan</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
