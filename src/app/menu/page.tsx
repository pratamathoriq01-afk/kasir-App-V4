"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { MenuItem } from "@/types";
import {
  fetchMenuItemsFromDB,
  getStoredMenuItems,
  saveMenuItemOptimistic,
  deleteMenuItemOptimistic,
  getStoredCategories,
  subscribePOSSync,
  sortCategories,
} from "@/lib/data-service";
import { getCategoryIcon } from "@/lib/category-icons";
import { supabase } from "@/lib/supabase";
import { isDemoMode } from "@/lib/demo-mode";
import VariantCategoryTab from "./components/VariantCategoryTab";
import MenuFormModal from "./components/MenuFormModal";
import VoucherManagementModal from "./components/VoucherManagementModal";
import AddOnManagementModal from "./components/AddOnManagementModal";
import CategoryManagementModal from "./components/CategoryManagementModal";
import StoreOperationalModal from "./components/StoreOperationalModal";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Plus,
  Search,
  Edit3,
  Trash2,
  CheckCircle2,
  XCircle,
  Ticket,
  Sparkles,
  Settings2,
  Layers,
  Clock,
  UtensilsCrossed,
  SlidersHorizontal,
  TrendingUp,
  PackageCheck,
} from "lucide-react";
import { toast } from "sonner";

export default function MenuPage() {
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [storedCategories, setStoredCategories] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      const cached = getStoredMenuItems();
      if (cached.length > 0) {
        setMenuItems(cached);
        setIsLoading(false);
      }
      setStoredCategories(getStoredCategories());
    });
    return () => cancelAnimationFrame(id);
  }, []);

  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("Semua");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isVoucherModalOpen, setIsVoucherModalOpen] = useState(false);
  const [isAddOnModalOpen, setIsAddOnModalOpen] = useState(false);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [isStoreModalOpen, setIsStoreModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [mainTab, setMainTab] = useState<"menu_utama" | "kategori_varian">(
    "menu_utama"
  );
  const [stockFilter, setStockFilter] = useState<
    "all" | "available" | "unavailable"
  >("all");

  const loadMenu = () => {
    fetchMenuItemsFromDB()
      .then((items) => setMenuItems(items))
      .finally(() => setIsLoading(false));
    setStoredCategories(getStoredCategories());
  };

  useEffect(() => {
    const id = requestAnimationFrame(() => loadMenu());

    const realtimeChannel = isDemoMode()
      ? null
      : supabase
          .channel("menu_page_realtime_stream")
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "MenuItem" },
            () => {
              loadMenu();
            }
          )
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "AddOn" },
            () => {
              loadMenu();
            }
          )
          .subscribe();

    const unsubscribe = subscribePOSSync((type) => {
      if (type === "MENU_UPDATED" || type === "CATEGORY_UPDATED") {
        loadMenu();
      }
    });

    return () => {
      cancelAnimationFrame(id);
      if (realtimeChannel) supabase.removeChannel(realtimeChannel);
      unsubscribe();
    };
  }, []);

  const handleSaveItem = async (item: MenuItem) => {
    const updated = await saveMenuItemOptimistic(item, menuItems);
    setMenuItems(updated);
    setIsModalOpen(false);
    setEditingItem(null);
    toast.success(`Menu "${item.name}" berhasil disimpan`);
  };

  const handleDeleteItem = async (item: MenuItem) => {
    toast(`Hapus "${item.name}"?`, {
      description: "Menu akan dihapus permanen dari Kasir POS dan Menu Digital.",
      action: {
        label: "Hapus",
        onClick: async () => {
          const updated = await deleteMenuItemOptimistic(item.id, menuItems);
          setMenuItems(updated);
          toast.success(`Menu "${item.name}" dihapus`);
        },
      },
    });
  };

  const handleToggleStatus = async (id: string) => {
    const targetItem = menuItems.find((m) => m.id === id);
    if (!targetItem) return;

    const updatedItem = { ...targetItem, isActive: !targetItem.isActive };
    const updated = await saveMenuItemOptimistic(updatedItem, menuItems);
    setMenuItems(updated);
    toast.success(
      updatedItem.isActive
        ? `"${targetItem.name}" diaktifkan`
        : `"${targetItem.name}" dinonaktifkan`
    );
  };

  const distinctCategories = sortCategories(
    Array.from(
      new Set([
        ...storedCategories,
        ...menuItems.map((m) => m.category || "Menu Alacarte"),
      ])
    ).filter(Boolean)
  );
  const dynamicCategories = ["Semua", ...distinctCategories];

  const filteredItems = menuItems.filter((item) => {
    const matchesCategory =
      activeCategory === "Semua" || item.category === activeCategory;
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
    return matchesCategory && matchesSearch && matchesStock;
  });

  const activeCount = menuItems.filter((m) => m.isActive !== false).length;
  const inactiveCount = menuItems.filter((m) => m.isActive === false).length;
  const avgMargin =
    menuItems.length > 0
      ? Math.round(
          menuItems.reduce((acc, m) => {
            const pct = m.price > 0 ? ((m.price - m.hpp) / m.price) * 100 : 0;
            return acc + pct;
          }, 0) / menuItems.length
        )
      : 0;

  return (
    <div className="space-y-5">
      {/* Top Bar: Primary Workspace Switcher + Operational Action Buttons */}
      <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-3">
        {/* Segmented Main Tabs with Framer Motion */}
        <div className="inline-flex items-center p-1 rounded-2xl bg-surface-muted border border-border-warm">
          {[
            {
              key: "menu_utama" as const,
              label: "Katalog Menu",
              count: menuItems.length,
              icon: UtensilsCrossed,
            },
            {
              key: "kategori_varian" as const,
              label: "Grup Varian & Add-On",
              count: null,
              icon: SlidersHorizontal,
            },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = mainTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setMainTab(tab.key)}
                className={`relative h-9 px-4 rounded-xl text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer ${
                  isActive
                    ? "text-white"
                    : "text-ink-secondary hover:text-ink-primary"
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="menu-main-tab"
                    transition={{
                      type: "spring",
                      stiffness: 450,
                      damping: 35,
                    }}
                    className="absolute inset-0 rounded-xl bg-[#181412] dark:bg-brand-500 shadow-xs"
                  />
                )}
                <Icon
                  className="w-3.5 h-3.5 relative z-10"
                  strokeWidth={1.85}
                />
                <span className="relative z-10">{tab.label}</span>
                {tab.count !== null && (
                  <span
                    className={`relative z-10 px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums leading-none ${
                      isActive
                        ? "bg-white/20 text-white"
                        : "bg-surface-card text-ink-secondary"
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Action Toolbar: Compact Kelola Dropdown on Mobile, Full Buttons on Desktop */}
        <div className="flex items-center gap-2 w-full lg:w-auto justify-between sm:justify-end">
          {/* Mobile Consolidated Settings Dropdown */}
          <div className="sm:hidden">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-9 px-3 text-xs font-semibold gap-1.5 rounded-xl bg-surface-card border-border-warm text-ink-secondary cursor-pointer shadow-soft-card"
                >
                  <Settings2 className="w-3.5 h-3.5" strokeWidth={1.85} />
                  <span>Kelola Lainnya</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="start"
                className="w-52 rounded-2xl bg-surface-card border-border-warm shadow-ambient"
              >
                <DropdownMenuItem
                  onClick={() => setIsStoreModalOpen(true)}
                  className="text-xs font-medium gap-2 rounded-xl cursor-pointer"
                >
                  <Clock className="w-3.5 h-3.5 text-forest-600" />
                  Jam Operasional
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => setIsCategoryModalOpen(true)}
                  className="text-xs font-medium gap-2 rounded-xl cursor-pointer"
                >
                  <Layers className="w-3.5 h-3.5 text-ink-secondary" />
                  Wadah Kategori
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => setIsAddOnModalOpen(true)}
                  className="text-xs font-medium gap-2 rounded-xl cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-gold-500" />
                  Kelola Add-On
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => setIsVoucherModalOpen(true)}
                  className="text-xs font-medium gap-2 rounded-xl cursor-pointer"
                >
                  <Ticket className="w-3.5 h-3.5 text-brand-500" />
                  Kelola Voucher
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          {/* Desktop / Tablet Individual Quick Buttons */}
          <div className="hidden sm:flex items-center gap-2 flex-wrap">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsStoreModalOpen(true)}
              className="h-9 px-3 text-xs font-semibold gap-1.5 rounded-xl bg-surface-card border-border-warm text-ink-secondary hover:text-ink-primary hover:bg-surface-muted cursor-pointer shadow-soft-card"
            >
              <Clock className="w-3.5 h-3.5 text-forest-600" strokeWidth={1.85} />
              <span>Jam Operasional</span>
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsCategoryModalOpen(true)}
              className="h-9 px-3 text-xs font-semibold gap-1.5 rounded-xl bg-surface-card border-border-warm text-ink-secondary hover:text-ink-primary hover:bg-surface-muted cursor-pointer shadow-soft-card"
            >
              <Layers className="w-3.5 h-3.5 text-ink-secondary" strokeWidth={1.85} />
              <span>Wadah Kategori</span>
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsAddOnModalOpen(true)}
              className="h-9 px-3 text-xs font-semibold gap-1.5 rounded-xl bg-surface-card border-border-warm text-ink-secondary hover:text-ink-primary hover:bg-surface-muted cursor-pointer shadow-soft-card"
            >
              <Sparkles className="w-3.5 h-3.5 text-gold-500" strokeWidth={1.85} />
              <span>Add-On</span>
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsVoucherModalOpen(true)}
              className="h-9 px-3 text-xs font-semibold gap-1.5 rounded-xl bg-surface-card border-border-warm text-ink-secondary hover:text-ink-primary hover:bg-surface-muted cursor-pointer shadow-soft-card"
            >
              <Ticket className="w-3.5 h-3.5 text-brand-500" strokeWidth={1.85} />
              <span>Voucher</span>
            </Button>
          </div>

          <Button
            size="sm"
            onClick={() => {
              setEditingItem(null);
              setIsModalOpen(true);
            }}
            className="h-9 px-4 text-xs font-bold gap-1.5 rounded-xl bg-brand-500 hover:bg-brand-600 text-white shadow-[0_4px_14px_rgba(200,67,27,0.28)] cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" strokeWidth={2.2} />
            <span>Tambah Menu</span>
          </Button>
        </div>
      </div>

      {mainTab === "kategori_varian" ? (
        <VariantCategoryTab />
      ) : (
        <>
          {/* Enterprise KPI Overview Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="bg-surface-card p-4 rounded-2xl border border-border-warm shadow-soft-card flex items-center justify-between">
              <div>
                <span className="text-xs font-medium text-ink-muted block">
                  Total Katalog
                </span>
                <h3 className="font-heading text-xl font-bold text-ink-primary tabular-nums mt-1">
                  {menuItems.length}
                  <span className="text-xs font-medium text-ink-muted ml-1">
                    item
                  </span>
                </h3>
              </div>
              <div className="w-10 h-10 rounded-xl bg-brand-50 dark:bg-brand-500/15 text-brand-500 flex items-center justify-center shrink-0">
                <UtensilsCrossed className="w-5 h-5" strokeWidth={1.85} />
              </div>
            </div>

            <div className="bg-surface-card p-4 rounded-2xl border border-border-warm shadow-soft-card flex items-center justify-between">
              <div>
                <span className="text-xs font-medium text-ink-muted block">
                  Menu Aktif / Tersedia
                </span>
                <h3 className="font-heading text-xl font-bold text-forest-600 dark:text-forest-200 tabular-nums mt-1">
                  {activeCount}
                  <span className="text-xs font-medium text-ink-muted ml-1">
                    / {menuItems.length}
                  </span>
                </h3>
              </div>
              <div className="w-10 h-10 rounded-xl bg-forest-50 dark:bg-forest-700/20 text-forest-600 dark:text-forest-200 flex items-center justify-center shrink-0">
                <PackageCheck className="w-5 h-5" strokeWidth={1.85} />
              </div>
            </div>

            <div className="bg-surface-card p-4 rounded-2xl border border-border-warm shadow-soft-card flex items-center justify-between">
              <div>
                <span className="text-xs font-medium text-ink-muted block">
                  Wadah Kategori
                </span>
                <h3 className="font-heading text-xl font-bold text-ink-primary tabular-nums mt-1">
                  {distinctCategories.length}
                  <span className="text-xs font-medium text-ink-muted ml-1">
                    grup
                  </span>
                </h3>
              </div>
              <div className="w-10 h-10 rounded-xl bg-surface-muted text-ink-secondary flex items-center justify-center shrink-0">
                <Layers className="w-5 h-5" strokeWidth={1.85} />
              </div>
            </div>

            <div className="bg-surface-card p-4 rounded-2xl border border-border-warm shadow-soft-card flex items-center justify-between">
              <div>
                <span className="text-xs font-medium text-ink-muted block">
                  Rata-rata Margin Laba
                </span>
                <h3 className="font-heading text-xl font-bold text-ink-primary tabular-nums mt-1">
                  {avgMargin}%
                </h3>
              </div>
              <div className="w-10 h-10 rounded-xl bg-gold-50 dark:bg-gold-600/20 text-gold-600 dark:text-gold-200 flex items-center justify-center shrink-0">
                <TrendingUp className="w-5 h-5" strokeWidth={1.85} />
              </div>
            </div>
          </div>

          {/* Single Unified Search, Category & Stock Filter Bar */}
          <div className="bg-surface-card p-3.5 rounded-2xl border border-border-warm shadow-soft-card space-y-3">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              {/* Search */}
              <div className="relative flex-1 sm:max-w-sm">
                <Search
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-muted"
                  strokeWidth={1.85}
                />
                <Input
                  type="text"
                  placeholder="Cari nama menu, deskripsi, atau kategori..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9 h-9.5 text-xs bg-surface-muted border-transparent focus:border-brand-400 focus:bg-surface-card font-medium rounded-xl"
                />
              </div>

              {/* Single Stock Filter Switcher */}
              <div className="inline-flex items-center bg-surface-muted p-1 rounded-xl border border-border-warm shrink-0 self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => setStockFilter("all")}
                  className={`px-3 py-1.5 rounded-[10px] text-xs font-semibold transition-all cursor-pointer tabular-nums ${
                    stockFilter === "all"
                      ? "bg-surface-card text-ink-primary shadow-xs"
                      : "text-ink-secondary hover:text-ink-primary"
                  }`}
                >
                  Semua ({menuItems.length})
                </button>
                <button
                  type="button"
                  onClick={() => setStockFilter("available")}
                  className={`px-3 py-1.5 rounded-[10px] text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 tabular-nums ${
                    stockFilter === "available"
                      ? "bg-forest-600 text-white shadow-xs"
                      : "text-ink-secondary hover:text-forest-600"
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      stockFilter === "available" ? "bg-white" : "bg-forest-600"
                    }`}
                  />
                  Tersedia ({activeCount})
                </button>
                <button
                  type="button"
                  onClick={() => setStockFilter("unavailable")}
                  className={`px-3 py-1.5 rounded-[10px] text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 tabular-nums ${
                    stockFilter === "unavailable"
                      ? "bg-rose-600 text-white shadow-xs"
                      : "text-ink-secondary hover:text-rose-600"
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      stockFilter === "unavailable" ? "bg-white" : "bg-rose-600"
                    }`}
                  />
                  Habis ({inactiveCount})
                </button>
              </div>
            </div>

            {/* Category Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar pt-1 border-t border-border-warm/60">
              {dynamicCategories.map((cat) => {
                const Icon = getCategoryIcon(cat);
                const isSelected = activeCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setActiveCategory(cat)}
                    className={`h-8 px-3 rounded-xl text-xs font-semibold transition-all shrink-0 cursor-pointer flex items-center gap-1.5 ${
                      isSelected
                        ? "bg-[#181412] text-white dark:bg-brand-500 shadow-xs"
                        : "bg-surface-muted text-ink-secondary hover:text-ink-primary hover:bg-surface-subtle"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" strokeWidth={1.85} />
                    <span>{cat}</span>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => setIsCategoryModalOpen(true)}
                className="h-8 px-3 rounded-xl text-xs font-semibold transition-all shrink-0 cursor-pointer inline-flex items-center gap-1.5 bg-surface-card hover:bg-surface-muted text-ink-secondary hover:text-ink-primary border border-border-warm"
              >
                <Settings2 className="w-3.5 h-3.5" strokeWidth={1.85} />
                <span>Atur</span>
              </button>
            </div>
          </div>

          {/* Mobile Card List View */}
          <div className="md:hidden space-y-3">
            {isLoading && menuItems.length === 0 ? (
              Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="h-36 rounded-2xl border border-border-warm skeleton-shimmer"
                />
              ))
            ) : filteredItems.length === 0 ? (
              <div className="bg-surface-card rounded-2xl border border-border-warm p-10 text-center text-ink-muted text-xs font-medium">
                Belum ada menu yang cocok dengan filter ini.
              </div>
            ) : (
              filteredItems.map((item) => {
                const profit = item.price - item.hpp;
                const marginPct =
                  item.price > 0 ? Math.round((profit / item.price) * 100) : 0;
                const FallbackIcon = getCategoryIcon(item.category);

                return (
                  <div
                    key={item.id}
                    className="bg-surface-card p-4 rounded-2xl border border-border-warm shadow-soft-card space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-12 h-12 rounded-xl bg-surface-muted border border-border-warm flex items-center justify-center overflow-hidden shrink-0 text-ink-muted">
                          {item.imageUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={item.imageUrl}
                              alt={item.name}
                              className="w-12 h-12 object-cover"
                            />
                          ) : (
                            <FallbackIcon className="w-5 h-5" strokeWidth={1.85} />
                          )}
                        </div>
                        <div className="min-w-0">
                          <h4 className="font-heading font-bold text-ink-primary text-sm truncate">
                            {item.name}
                          </h4>
                          <p className="text-[11px] text-ink-muted truncate">
                            {item.category}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleToggleStatus(item.id)}
                        className={`shrink-0 inline-flex items-center gap-1 h-7 px-2.5 rounded-full text-[11px] font-semibold border cursor-pointer ${
                          item.isActive
                            ? "bg-forest-50 text-forest-600 border-forest-200 dark:bg-forest-700/20 dark:text-forest-200"
                            : "bg-rose-50 text-rose-600 border-rose-200 dark:bg-rose-950/30 dark:text-rose-300"
                        }`}
                      >
                        {item.isActive ? (
                          <>
                            <CheckCircle2 className="w-3 h-3" strokeWidth={2} />
                            Aktif
                          </>
                        ) : (
                          <>
                            <XCircle className="w-3 h-3" strokeWidth={2} />
                            Habis
                          </>
                        )}
                      </button>
                    </div>

                    <div className="grid grid-cols-3 gap-2 bg-surface-canvas p-3 rounded-xl text-xs border border-border-warm text-center tabular-nums">
                      <div>
                        <span className="text-[10.5px] text-ink-muted block">
                          Harga Jual
                        </span>
                        <span className="font-heading font-bold text-ink-primary">
                          Rp {item.price.toLocaleString("id-ID")}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10.5px] text-ink-muted block">
                          HPP
                        </span>
                        <span className="font-medium text-ink-secondary">
                          Rp {item.hpp.toLocaleString("id-ID")}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10.5px] text-ink-muted block">
                          Margin
                        </span>
                        <span className="font-bold text-forest-600 dark:text-forest-200">
                          {marginPct}%
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-1.5 pt-1 border-t border-border-warm">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setEditingItem(item);
                          setIsModalOpen(true);
                        }}
                        className="h-8 text-xs font-semibold text-ink-secondary hover:text-ink-primary rounded-xl gap-1 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" strokeWidth={1.85} />
                        Edit
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDeleteItem(item)}
                        className="h-8 text-xs font-semibold text-rose-600 hover:bg-rose-50 rounded-xl gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" strokeWidth={1.85} />
                        Hapus
                      </Button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Desktop Enterprise Data Table */}
          <div className="hidden md:block bg-surface-card rounded-2xl border border-border-warm overflow-hidden shadow-soft-card">
            <Table>
              <TableHeader className="bg-surface-muted/80 border-b border-border-warm">
                <TableRow className="hover:bg-transparent">
                  <TableHead className="font-semibold text-[11px] uppercase tracking-wider text-ink-muted py-3.5 pl-5">
                    Produk
                  </TableHead>
                  <TableHead className="font-semibold text-[11px] uppercase tracking-wider text-ink-muted">
                    Kategori
                  </TableHead>
                  <TableHead className="font-semibold text-[11px] uppercase tracking-wider text-ink-muted text-right">
                    Harga Jual
                  </TableHead>
                  <TableHead className="font-semibold text-[11px] uppercase tracking-wider text-ink-muted text-right">
                    HPP / Modal
                  </TableHead>
                  <TableHead className="font-semibold text-[11px] uppercase tracking-wider text-ink-muted text-right">
                    Laba Bersih
                  </TableHead>
                  <TableHead className="font-semibold text-[11px] uppercase tracking-wider text-ink-muted text-center">
                    Status
                  </TableHead>
                  <TableHead className="font-semibold text-[11px] uppercase tracking-wider text-ink-muted text-right pr-5">
                    Aksi
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading && menuItems.length === 0 ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <TableRow key={i}>
                      <TableCell colSpan={7} className="p-4">
                        <div className="h-10 rounded-xl skeleton-shimmer" />
                      </TableCell>
                    </TableRow>
                  ))
                ) : filteredItems.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={7}
                      className="py-12 text-center text-ink-muted text-xs font-medium"
                    >
                      Belum ada menu dalam filter kategori ini.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredItems.map((item) => {
                    const profit = item.price - item.hpp;
                    const marginPct =
                      item.price > 0
                        ? Math.round((profit / item.price) * 100)
                        : 0;
                    const FallbackIcon = getCategoryIcon(item.category);

                    return (
                      <TableRow
                        key={item.id}
                        className="hover:bg-surface-subtle/40 transition-colors border-b border-border-warm/60 last:border-b-0 group"
                      >
                        <TableCell className="py-3.5 pl-5">
                          <div className="flex items-center gap-3">
                            <div className="w-11 h-11 rounded-xl bg-surface-muted border border-border-warm flex items-center justify-center overflow-hidden shrink-0 text-ink-muted">
                              {item.imageUrl ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={item.imageUrl}
                                  alt={item.name}
                                  className="w-11 h-11 object-cover"
                                />
                              ) : (
                                <FallbackIcon
                                  className="w-4.5 h-4.5"
                                  strokeWidth={1.85}
                                />
                              )}
                            </div>
                            <div className="min-w-0 max-w-[300px]">
                              <h4 className="font-heading font-bold text-ink-primary text-sm group-hover:text-brand-600 dark:group-hover:text-brand-400 transition-colors truncate">
                                {item.name}
                              </h4>
                              {item.description && (
                                <p className="text-xs text-ink-muted line-clamp-1">
                                  {item.description}
                                </p>
                              )}
                            </div>
                          </div>
                        </TableCell>

                        <TableCell>
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-surface-muted text-ink-secondary text-xs font-medium">
                            {item.category}
                          </span>
                        </TableCell>

                        <TableCell className="text-right font-heading font-bold text-ink-primary text-sm tabular-nums">
                          Rp {item.price.toLocaleString("id-ID")}
                        </TableCell>

                        <TableCell className="text-right font-medium text-ink-secondary text-xs tabular-nums">
                          Rp {item.hpp.toLocaleString("id-ID")}
                        </TableCell>

                        <TableCell className="text-right tabular-nums">
                          <div className="font-semibold text-forest-600 dark:text-forest-200 text-xs">
                            +Rp {profit.toLocaleString("id-ID")}
                          </div>
                          <div className="text-[11px] text-ink-muted">
                            Margin {marginPct}%
                          </div>
                        </TableCell>

                        <TableCell className="text-center">
                          <button
                            type="button"
                            onClick={() => handleToggleStatus(item.id)}
                            className={`inline-flex items-center gap-1.5 h-7 px-3 rounded-full text-[11px] font-semibold border transition-all cursor-pointer ${
                              item.isActive
                                ? "bg-forest-50 text-forest-600 border-forest-200 hover:bg-forest-100/70 dark:bg-forest-700/20 dark:text-forest-200"
                                : "bg-rose-50 text-rose-600 border-rose-200 hover:bg-rose-100/70 dark:bg-rose-950/30 dark:text-rose-300"
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                item.isActive ? "bg-forest-600" : "bg-rose-600"
                              }`}
                            />
                            {item.isActive ? "Aktif" : "Habis"}
                          </button>
                        </TableCell>

                        <TableCell className="text-right pr-5">
                          <div className="inline-flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => {
                                setEditingItem(item);
                                setIsModalOpen(true);
                              }}
                              className="text-ink-muted hover:text-ink-primary hover:bg-surface-muted cursor-pointer w-8 h-8 rounded-xl"
                              title="Edit menu"
                            >
                              <Edit3 className="w-4 h-4" strokeWidth={1.85} />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleDeleteItem(item)}
                              className="text-ink-muted hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer w-8 h-8 rounded-xl"
                              title="Hapus menu"
                            >
                              <Trash2 className="w-4 h-4" strokeWidth={1.85} />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </>
      )}

      {/* Modals */}
      <MenuFormModal
        isOpen={isModalOpen}
        itemToEdit={editingItem}
        onClose={() => setIsModalOpen(false)}
        onSave={handleSaveItem}
      />

      <VoucherManagementModal
        isOpen={isVoucherModalOpen}
        onClose={() => setIsVoucherModalOpen(false)}
      />

      <AddOnManagementModal
        isOpen={isAddOnModalOpen}
        onClose={() => setIsAddOnModalOpen(false)}
      />

      <CategoryManagementModal
        isOpen={isCategoryModalOpen}
        onClose={() => {
          setIsCategoryModalOpen(false);
          setStoredCategories(getStoredCategories());
        }}
        menuItems={menuItems}
        onCategoriesChange={(newCats, updatedItems) => {
          setStoredCategories(newCats);
          if (updatedItems) setMenuItems(updatedItems);
        }}
      />

      <StoreOperationalModal
        isOpen={isStoreModalOpen}
        onClose={() => setIsStoreModalOpen(false)}
      />
    </div>
  );
}
