"use client";

import { useState, useEffect } from "react";
import { MenuItem } from "@/types";
import {
  fetchMenuItemsFromDB,
  getStoredMenuItems,
  saveMenuItemOptimistic,
  deleteMenuItemOptimistic,
  getStoredCategories,
  broadcastPOSSync,
  subscribePOSSync,
} from "@/lib/data-service";
import VariantCategoryTab from "./components/VariantCategoryTab";
import MenuFormModal from "./components/MenuFormModal";
import VoucherManagementModal from "./components/VoucherManagementModal";
import AddOnManagementModal from "./components/AddOnManagementModal";
import CategoryManagementModal from "./components/CategoryManagementModal";
import StoreOperationalModal from "./components/StoreOperationalModal";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, Search, Edit3, Trash2, CheckCircle2, XCircle, Utensils, Coffee, Ticket, Sparkles, Settings2, Layers, Clock } from "lucide-react";

import { supabase } from "@/lib/supabase";

export default function MenuPage() {
  const [menuItems, setMenuItems] = useState<MenuItem[]>(() => getStoredMenuItems());
  const [storedCategories, setStoredCategories] = useState<string[]>(() => getStoredCategories());
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("Semua");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isVoucherModalOpen, setIsVoucherModalOpen] = useState(false);
  const [isAddOnModalOpen, setIsAddOnModalOpen] = useState(false);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [isStoreModalOpen, setIsStoreModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);

  const loadMenu = () => {
    fetchMenuItemsFromDB().then((items) => setMenuItems(items));
    setStoredCategories(getStoredCategories());
  };

  useEffect(() => {
    loadMenu();

    const realtimeChannel = supabase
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
      supabase.removeChannel(realtimeChannel);
      unsubscribe();
    };
  }, []);

  const handleSaveItem = async (item: MenuItem) => {
    const updated = await saveMenuItemOptimistic(item, menuItems);
    setMenuItems(updated);
    setIsModalOpen(false);
    setEditingItem(null);
  };

  const handleDeleteItem = async (id: string) => {
    if (!confirm("Apakah Anda yakin ingin menghapus menu ini dari database?")) return;
    const updated = await deleteMenuItemOptimistic(id, menuItems);
    setMenuItems(updated);
  };

  const handleToggleStatus = async (id: string) => {
    const targetItem = menuItems.find((m) => m.id === id);
    if (!targetItem) return;

    const updatedItem = { ...targetItem, isActive: !targetItem.isActive };
    const updated = await saveMenuItemOptimistic(updatedItem, menuItems);
    setMenuItems(updated);
  };

  const [mainTab, setMainTab] = useState<"menu_utama" | "kategori_varian">("menu_utama");
  const [stockFilter, setStockFilter] = useState<"all" | "available" | "unavailable">("all");

  const dynamicCategories = Array.from(
    new Set([
      "Semua",
      ...storedCategories,
      ...menuItems.map((m) => m.category || "Menu Alacarte"),
    ])
  ).filter(Boolean);

  const filteredItems = menuItems.filter((item) => {
    const matchesCategory =
      activeCategory === "Semua" || item.category === activeCategory;
    const matchesSearch =
      item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.description && item.description.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (item.category && item.category.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchesStock =
      stockFilter === "all" ||
      (stockFilter === "available" && item.isActive) ||
      (stockFilter === "unavailable" && !item.isActive);
    return matchesCategory && matchesSearch && matchesStock;
  });

  const countAyam = menuItems.filter((m) => m.category === "Menu Ayam Nyamleng").length;
  const countIkan = menuItems.filter((m) => m.category === "Menu Ikan Nyamleng").length;
  const countMinuman = menuItems.filter((m) => m.category === "Menu Minuman").length;
  const countAlacarte = menuItems.filter((m) => m.category === "Menu Alacarte").length;

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Primary GrabMerchant-style 2-Tab Bar */}
      <div className="flex items-center gap-2 border-b border-border pb-3">
        <button
          type="button"
          onClick={() => setMainTab("menu_utama")}
          className={`px-5 py-2.5 rounded-2xl text-xs sm:text-sm font-black transition-all cursor-pointer flex items-center gap-2 ${
            mainTab === "menu_utama"
              ? "bg-primary text-primary-foreground shadow-md ring-2 ring-primary/30"
              : "bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground"
          }`}
        >
          <span>📋 Menu Utama</span>
          <Badge variant="secondary" className="font-mono text-[10px] px-2 py-0">
            {menuItems.length}
          </Badge>
        </button>

        <button
          type="button"
          onClick={() => setMainTab("kategori_varian")}
          className={`px-5 py-2.5 rounded-2xl text-xs sm:text-sm font-black transition-all cursor-pointer flex items-center gap-2 ${
            mainTab === "kategori_varian"
              ? "bg-primary text-primary-foreground shadow-md ring-2 ring-primary/30"
              : "bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground"
          }`}
        >
          <span>⚙️ Kategori Varian</span>
          <Badge variant="secondary" className="font-mono text-[10px] px-2 py-0 bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/30">
            Add-On Groups
          </Badge>
        </button>
      </div>

      {mainTab === "kategori_varian" ? (
        <VariantCategoryTab />
      ) : (
        <>
          {/* Top Header Banner */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div>
              <h1 className="text-xl sm:text-2xl font-black tracking-tight text-foreground">
                Kelola Menu &amp; Produk
              </h1>
              <p className="text-xs text-muted-foreground mt-0.5">
                Atur daftar makanan, minuman, modal HPP, margin laba, serta harga jual Kedai Nyamleng.
              </p>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-end flex-wrap">
              <Button
                variant="outline"
                onClick={() => setIsStoreModalOpen(true)}
                className="flex-1 sm:flex-initial h-10 px-3.5 text-xs font-bold gap-2 cursor-pointer shrink-0 border-emerald-500/40 text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 hover:bg-emerald-500/20 rounded-xl"
              >
                <Clock className="w-4 h-4 text-emerald-500 stroke-[2.5]" />
                <span className="truncate">Jam Operasional</span>
              </Button>

              <Button
                variant="outline"
                onClick={() => setIsCategoryModalOpen(true)}
                className="flex-1 sm:flex-initial h-10 px-3.5 text-xs font-bold gap-2 cursor-pointer shrink-0 border-blue-500/40 text-blue-600 dark:text-blue-400 bg-blue-500/10 hover:bg-blue-500/20 rounded-xl"
              >
                <Layers className="w-4 h-4 text-blue-500 stroke-[2.5]" />
                <span className="truncate">Kelola Wadah</span>
              </Button>

              <Button
                variant="outline"
                onClick={() => setIsAddOnModalOpen(true)}
                className="flex-1 sm:flex-initial h-10 px-3.5 text-xs font-bold gap-2 cursor-pointer shrink-0 border-amber-500/40 text-amber-600 dark:text-amber-400 bg-amber-500/10 hover:bg-amber-500/20 rounded-xl"
              >
                <Sparkles className="w-4 h-4 text-amber-500 stroke-[2.5]" />
                <span className="truncate">Kelola Add-On</span>
              </Button>

              <Button
                variant="outline"
                onClick={() => setIsVoucherModalOpen(true)}
                className="flex-1 sm:flex-initial h-10 px-3.5 text-xs font-bold gap-2 cursor-pointer shrink-0 rounded-xl"
              >
                <Ticket className="w-4 h-4 text-amber-500 stroke-[2.5]" />
                <span className="truncate">Voucher Digital</span>
              </Button>

              <Button
                onClick={() => {
                  setEditingItem(null);
                  setIsModalOpen(true);
                }}
                className="flex-1 sm:flex-initial h-10 px-4 text-xs font-black gap-2 cursor-pointer shrink-0 bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl shadow-sm"
              >
                <Plus className="w-4 h-4 stroke-[3]" />
                <span className="truncate">+ Tambah Menu</span>
              </Button>
            </div>
          </div>

      {/* Overview Stat Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
        <div className="bg-card p-4 rounded-2xl border border-border shadow-xs flex items-center gap-3.5 transition-colors">
          <div className="p-3 rounded-2xl bg-primary/10 text-primary font-bold text-lg">
            📋
          </div>
          <div>
            <span className="text-xs text-muted-foreground font-semibold block">Total Menu</span>
            <h3 className="text-base sm:text-lg font-black text-foreground font-mono">{menuItems.length} Item</h3>
          </div>
        </div>

        <div className="bg-card p-4 rounded-2xl border border-border shadow-xs flex items-center gap-3.5 transition-colors">
          <div className="p-3 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 font-bold text-lg">
            🍗
          </div>
          <div>
            <span className="text-xs text-muted-foreground font-semibold block">Ayam Nyamleng</span>
            <h3 className="text-base sm:text-lg font-black text-foreground font-mono">{countAyam} Item</h3>
          </div>
        </div>

        <div className="bg-card p-4 rounded-2xl border border-border shadow-xs flex items-center gap-3.5 transition-colors">
          <div className="p-3 rounded-2xl bg-blue-500/10 text-blue-600 dark:text-blue-400 text-lg">
            <Coffee className="w-5 h-5" />
          </div>
          <div>
            <span className="text-xs text-muted-foreground font-semibold block">Minuman Segar</span>
            <h3 className="text-base sm:text-lg font-black text-foreground font-mono">{countMinuman} Item</h3>
          </div>
        </div>

        <div className="bg-card p-4 rounded-2xl border border-border shadow-xs flex items-center gap-3.5 transition-colors">
          <div className="p-3 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-bold text-lg">
            🍱
          </div>
          <div>
            <span className="text-xs text-muted-foreground font-semibold block">Alacarte &amp; Lainnya</span>
            <h3 className="text-base sm:text-lg font-black text-foreground font-mono">{countAlacarte + countIkan} Item</h3>
          </div>
        </div>
      </div>

      {/* Stock Availability Filter Sub-Tabs (GrabMerchant style) */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
        <button
          type="button"
          onClick={() => setStockFilter("all")}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer shrink-0 ${
            stockFilter === "all"
              ? "bg-foreground text-background shadow-xs font-black"
              : "bg-muted text-muted-foreground hover:bg-muted/80 hover:text-foreground"
          }`}
        >
          Semua ({menuItems.length})
        </button>
        <button
          type="button"
          onClick={() => setStockFilter("available")}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer shrink-0 flex items-center gap-1.5 ${
            stockFilter === "available"
              ? "bg-emerald-600 text-white shadow-xs font-black"
              : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/20 border border-emerald-500/20"
          }`}
        >
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse inline-block" />
          Tersedia ({menuItems.filter((m) => m.isActive).length})
        </button>
        <button
          type="button"
          onClick={() => setStockFilter("unavailable")}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer shrink-0 flex items-center gap-1.5 ${
            stockFilter === "unavailable"
              ? "bg-rose-600 text-white shadow-xs font-black"
              : "bg-rose-500/10 text-rose-600 dark:text-rose-400 hover:bg-rose-500/20 border border-rose-500/20"
          }`}
        >
          <span className="w-2 h-2 rounded-full bg-rose-500 inline-block" />
          Tidak Tersedia ({menuItems.filter((m) => !m.isActive).length})
        </button>
      </div>

      {/* Search & Filter Bar */}
      <div className="bg-card p-4 rounded-2xl border border-border shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3.5 transition-colors">
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            type="text"
            placeholder="Cari nama menu / deskripsi / kategori..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 h-10 text-xs sm:text-sm bg-background border-input font-medium rounded-xl"
          />
        </div>

        {/* Dynamic Category Container Pills */}
        <div className="w-full sm:w-auto flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
          {dynamicCategories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setActiveCategory(cat)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
                activeCategory === cat
                  ? "bg-primary text-primary-foreground shadow-xs ring-1 ring-primary/40 font-extrabold"
                  : "bg-muted text-muted-foreground hover:text-foreground hover:bg-muted/80"
              }`}
            >
              {cat}
            </button>
          ))}

          <button
            type="button"
            onClick={() => setIsCategoryModalOpen(true)}
            className="px-3 py-2 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer flex items-center gap-1.5 bg-blue-500/10 hover:bg-blue-500/20 text-blue-600 dark:text-blue-400 border border-blue-500/30"
            title="Kelola / Ganti Nama Wadah Kategori"
          >
            <Settings2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Atur Wadah</span>
          </button>
        </div>

        {/* Stock Filter Switcher */}
        <div className="flex items-center gap-1.5 bg-muted/60 p-1 rounded-xl border border-border shrink-0">
          <button
            type="button"
            onClick={() => setStockFilter("all")}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              stockFilter === "all"
                ? "bg-background text-foreground shadow-xs font-black"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Semua ({menuItems.length})
          </button>
          <button
            type="button"
            onClick={() => setStockFilter("available")}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              stockFilter === "available"
                ? "bg-emerald-500 text-slate-950 font-black shadow-xs"
                : "text-muted-foreground hover:text-emerald-500"
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            Tersedia ({menuItems.filter((m) => m.isActive !== false).length})
          </button>
          <button
            type="button"
            onClick={() => setStockFilter("unavailable")}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              stockFilter === "unavailable"
                ? "bg-rose-500 text-white font-black shadow-xs"
                : "text-muted-foreground hover:text-rose-500"
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-rose-500" />
            Habis ({menuItems.filter((m) => m.isActive === false).length})
          </button>
        </div>
      </div>

      {/* Mobile Card List View (< md screens) */}
      <div className="md:hidden space-y-3.5">
        {filteredItems.length === 0 ? (
          <div className="bg-card rounded-2xl border border-border p-8 text-center text-muted-foreground text-xs font-bold">
            Belum ada menu dalam kategori ini.
          </div>
        ) : (
          filteredItems.map((item) => {
            const profit = item.price - item.hpp;
            const marginPct = item.price > 0 ? Math.round((profit / item.price) * 100) : 0;

            return (
              <div
                key={item.id}
                className="bg-card p-4 rounded-2xl border border-border shadow-xs space-y-3.5 transition-colors"
              >
                {/* Header Row */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-12 h-12 rounded-2xl bg-muted border border-border flex items-center justify-center text-xl overflow-hidden shrink-0">
                      {item.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={item.imageUrl}
                          alt={item.name}
                          className="w-12 h-12 object-cover rounded-2xl"
                        />
                      ) : (
                        <span>
                          {item.category === "Makanan" ? "🍽️" : item.category === "Minuman" ? "🥤" : "🍟"}
                        </span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <h4 className="font-extrabold text-foreground text-sm truncate">{item.name}</h4>
                      {item.description && (
                        <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5">{item.description}</p>
                      )}
                      <span className="text-xs text-muted-foreground/70 font-mono">ID: {item.id}</span>
                    </div>
                  </div>

                  {/* Status Pill Button */}
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    onClick={() => handleToggleStatus(item.id)}
                    className={`shrink-0 h-7 px-3 rounded-full text-xs font-bold cursor-pointer ${
                      item.isActive
                        ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                        : "bg-muted text-muted-foreground border-border"
                    }`}
                  >
                    {item.isActive ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" /> Aktif
                      </>
                    ) : (
                      <>
                        <XCircle className="w-3.5 h-3.5" /> Nonaktif
                      </>
                    )}
                  </Button>
                </div>

                {/* Pricing & Profit Grid */}
                <div className="grid grid-cols-3 gap-2 bg-muted/40 p-3 rounded-2xl text-xs border border-border text-center">
                  <div>
                    <span className="text-xs text-muted-foreground font-bold block mb-0.5">Harga Jual</span>
                    <span className="font-black font-mono text-primary text-xs sm:text-sm">
                      Rp {item.price.toLocaleString("id-ID")}
                    </span>
                  </div>
                  <div>
                    <span className="text-xs text-muted-foreground font-bold block mb-0.5">HPP / Modal</span>
                    <span className="font-semibold font-mono text-muted-foreground text-xs sm:text-sm">
                      Rp {item.hpp.toLocaleString("id-ID")}
                    </span>
                  </div>
                  <div>
                    <span className="text-xs text-muted-foreground font-bold block mb-0.5">Margin Laba</span>
                    <span className="font-extrabold font-mono text-emerald-600 dark:text-emerald-400 text-xs sm:text-sm">
                      {marginPct}%
                    </span>
                  </div>
                </div>

                {/* Footer Action Buttons */}
                <div className="flex items-center justify-between pt-1 border-t border-border">
                  <Badge variant="secondary" className="text-xs font-bold px-2.5 py-0.5">
                    {item.category}
                  </Badge>

                  <div className="flex items-center gap-1.5">
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      onClick={() => {
                        setEditingItem(item);
                        setIsModalOpen(true);
                      }}
                      className="text-muted-foreground hover:text-primary cursor-pointer w-8 h-8 rounded-lg"
                      title="Edit menu"
                    >
                      <Edit3 className="w-4 h-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      onClick={() => handleDeleteItem(item.id)}
                      className="text-muted-foreground hover:text-destructive cursor-pointer w-8 h-8 rounded-lg"
                      title="Hapus menu"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Desktop Table View (>= md screens) */}
      <div className="hidden md:block bg-card rounded-2xl border border-border overflow-hidden shadow-xs transition-colors">
        <Table>
          <TableHeader className="bg-muted/50">
            <TableRow>
              <TableHead className="font-extrabold text-xs">Menu / Produk</TableHead>
              <TableHead className="font-extrabold text-xs">Wadah Kategori</TableHead>
              <TableHead className="font-extrabold text-xs text-right">Harga Jual</TableHead>
              <TableHead className="font-extrabold text-xs text-right">HPP / Modal</TableHead>
              <TableHead className="font-extrabold text-xs text-right">Laba / Margin</TableHead>
              <TableHead className="font-extrabold text-xs text-center">Status</TableHead>
              <TableHead className="font-extrabold text-xs text-center">Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredItems.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="p-8 text-center text-muted-foreground text-xs font-bold">
                  Belum ada menu dalam kategori ini.
                </TableCell>
              </TableRow>
            ) : (
              filteredItems.map((item) => {
                const profit = item.price - item.hpp;
                const marginPct = item.price > 0 ? Math.round((profit / item.price) * 100) : 0;

                return (
                  <TableRow
                    key={item.id}
                    className="hover:bg-muted/40 transition-colors group"
                  >
                    <TableCell className="p-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-muted border border-border flex items-center justify-center text-lg overflow-hidden shrink-0">
                          {item.imageUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={item.imageUrl}
                              alt={item.name}
                              className="w-10 h-10 object-cover rounded-xl"
                            />
                          ) : (
                            <span>
                              {item.category === "Makanan"
                                ? "🍽️"
                                : item.category === "Minuman"
                                ? "🥤"
                                : "🍟"}
                            </span>
                          )}
                        </div>
                        <div className="min-w-0 max-w-[280px]">
                          <h4 className="font-bold text-foreground text-xs sm:text-sm group-hover:text-primary transition-colors truncate">
                            {item.name}
                          </h4>
                          {item.description && (
                            <p className="text-xs text-muted-foreground line-clamp-1">
                              {item.description}
                            </p>
                          )}
                          <span className="text-xs text-muted-foreground/70 font-mono">
                            ID: {item.id}
                          </span>
                        </div>
                      </div>
                    </TableCell>

                    <TableCell className="p-4">
                      <Badge variant="secondary" className="font-bold text-xs">
                        {item.category}
                      </Badge>
                    </TableCell>

                    <TableCell className="p-4 text-right font-black font-mono text-primary text-xs sm:text-sm">
                      Rp {item.price.toLocaleString("id-ID")}
                    </TableCell>

                    <TableCell className="p-4 text-right font-medium font-mono text-muted-foreground text-xs sm:text-sm">
                      Rp {item.hpp.toLocaleString("id-ID")}
                    </TableCell>

                    <TableCell className="p-4 text-right font-extrabold font-mono text-emerald-600 dark:text-emerald-400 text-xs sm:text-sm">
                      <div>Rp {profit.toLocaleString("id-ID")}</div>
                      <div className="text-xs font-normal text-emerald-600/80 dark:text-emerald-400/80">({marginPct}%)</div>
                    </TableCell>

                    <TableCell className="p-4 text-center">
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        onClick={() => handleToggleStatus(item.id)}
                        className={`inline-flex items-center gap-1.5 h-7 px-3 rounded-full text-xs font-bold cursor-pointer ${
                          item.isActive
                            ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                            : "bg-muted text-muted-foreground border-border"
                        }`}
                      >
                        {item.isActive ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" /> Aktif
                          </>
                        ) : (
                          <>
                            <XCircle className="w-3.5 h-3.5" /> Nonaktif
                          </>
                        )}
                      </Button>
                    </TableCell>

                    <TableCell className="p-4 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <Button
                          variant="ghost"
                          size="icon-xs"
                          onClick={() => {
                            setEditingItem(item);
                            setIsModalOpen(true);
                          }}
                          className="text-muted-foreground hover:text-primary cursor-pointer w-8 h-8 rounded-lg"
                          title="Edit menu"
                        >
                          <Edit3 className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-xs"
                          onClick={() => handleDeleteItem(item.id)}
                          className="text-muted-foreground hover:text-destructive cursor-pointer w-8 h-8 rounded-lg"
                          title="Hapus menu"
                        >
                          <Trash2 className="w-4 h-4" />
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

      {/* Form Modal for Creating/Editing Item */}
      <MenuFormModal
        isOpen={isModalOpen}
        itemToEdit={editingItem}
        onClose={() => setIsModalOpen(false)}
        onSave={handleSaveItem}
      />

      {/* Voucher Digital Management Modal */}
      <VoucherManagementModal
        isOpen={isVoucherModalOpen}
        onClose={() => setIsVoucherModalOpen(false)}
      />

      {/* Add-On Management Modal */}
      <AddOnManagementModal
        isOpen={isAddOnModalOpen}
        onClose={() => setIsAddOnModalOpen(false)}
      />

      {/* Category / Wadah Management Modal */}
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

      {/* Store Operational Hours & Status Modal */}
      <StoreOperationalModal
        isOpen={isStoreModalOpen}
        onClose={() => setIsStoreModalOpen(false)}
      />
    </div>
  );
}
