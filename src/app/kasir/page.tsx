"use client";

import { useState, useEffect, useRef } from "react";
import { MenuItem, Transaction, AddOn } from "@/types";
import {
  fetchMenuItemsFromDB,
  getStoredMenuItems,
  saveMenuItemOptimistic,
  addTransaction,
  getNextOrderNumber,
  subscribePOSSync,
  fetchAddOnsFromDB,
  getStoredAddOns,
} from "@/lib/data-service";
import { supabase } from "@/lib/supabase";
import {
  playNotificationChime,
  warmUpAudioContext,
  unlockAudioContext,
  requestPushNotificationPermission,
  showOrderPushNotification,
} from "@/lib/audio-notifier";
import { useCartStore } from "@/store/cart-store";
import MenuGrid from "./components/MenuGrid";
import CartSection from "./components/CartSection";
import PaymentModal from "./components/PaymentModal";
import ReceiptModal from "./components/ReceiptModal";
import IncomingOrdersDrawer from "./components/IncomingOrdersDrawer";
import MenuFormModal from "@/app/menu/components/MenuFormModal";
import AddOnPickerModal from "./components/AddOnPickerModal";
import AddOnManagementModal from "@/app/menu/components/AddOnManagementModal";
import StoreOperationalModal from "@/app/menu/components/StoreOperationalModal";
import PrinterModal from "@/components/PrinterModal";
import { printerManager } from "@/lib/printer/printer-manager";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ArrowRight, ShoppingCart, Utensils, Bell, RefreshCw, Volume2, Sparkles, ShieldCheck, Plus, UtensilsCrossed, Clock, Store, Printer } from "lucide-react";

export default function KasirPage() {
  // Initialize with cached local items for instant 0ms initial render without blank screen
  const [menuItems, setMenuItems] = useState<MenuItem[]>(() => getStoredMenuItems());
  const [availableAddOns, setAvailableAddOns] = useState<AddOn[]>(() => getStoredAddOns());
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState<boolean>(false);
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState<boolean>(false);
  const [completedTransaction, setCompletedTransaction] = useState<Transaction | null>(null);

  // Quick Menu Modal (Core POS Menu Management)
  const [isMenuModalOpen, setIsMenuModalOpen] = useState<boolean>(false);
  const [itemToEdit, setItemToEdit] = useState<MenuItem | null>(null);

  // Store Operational Hours Modal
  const [isStoreModalOpen, setIsStoreModalOpen] = useState<boolean>(false);

  // Add-On Selection Modal & Management Modal
  const [selectedMenuItemForAddOns, setSelectedMenuItemForAddOns] = useState<MenuItem | null>(null);
  const [isAddOnPickerOpen, setIsAddOnPickerOpen] = useState<boolean>(false);
  const [isAddOnManagementOpen, setIsAddOnManagementOpen] = useState<boolean>(false);

  // Real-time Incoming Digital Orders State
  const [digitalOrders, setDigitalOrders] = useState<Transaction[]>([]);
  const [isOrdersDrawerOpen, setIsOrdersDrawerOpen] = useState<boolean>(false);
  const [newOrdersCount, setNewOrdersCount] = useState<number>(0);
  const knownTxIdsRef = useRef<Set<string>>(new Set());
  const isFirstLoadRef = useRef<boolean>(true);

  // Mobile active tab ("menu" | "cart" | "orders")
  const [mobileTab, setMobileTab] = useState<"menu" | "cart" | "orders">("menu");

  // Universal Printer Modal & Connection State
  const [isPrinterModalOpen, setIsPrinterModalOpen] = useState<boolean>(false);
  const [printerStatus, setPrinterStatus] = useState(() => printerManager.getPrinterStatus());

  useEffect(() => {
    const checkStatus = () => setPrinterStatus(printerManager.getPrinterStatus());
    checkStatus();
    const interval = setInterval(checkStatus, 2000);
    return () => clearInterval(interval);
  }, []);

  const {
    items,
    addItem,
    customerName,
    orderType,
    tableNumber,
    discountType,
    discountValue,
    cashReceived,
    clearCart,
    getSubtotal,
    getHppTotal,
    getDiscountAmount,
    getTaxAmount,
    getTotal,
    getNetProfit,
    getChange,
  } = useCartStore();

  const loadMenu = () => {
    fetchMenuItemsFromDB().then((loaded) => setMenuItems(loaded));
  };

  const loadAddOns = () => {
    fetchAddOnsFromDB().then((loaded) => setAvailableAddOns(loaded));
  };

  // 1. Core Supabase Realtime WebSocket Connection (0ms Instant Latency)
  useEffect(() => {
    loadMenu();
    loadAddOns();
    loadDigitalOrders();
    unlockAudioContext();
    requestPushNotificationPermission();

    // Direct Supabase WebSocket Channel Subscription
    const realtimeChannel = supabase
      .channel("kasir_realtime_orders_stream")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "Transaction" },
        (payload) => {
          console.log("⚡ [SUPABASE REALTIME WS EVENT RECEIVED]:", payload.eventType, payload.new);
          loadDigitalOrders();
          // Only chime on new incoming orders (INSERT), avoid annoying repetitive chimes on status updates
          if (payload.eventType === "INSERT") {
            warmUpAudioContext();
            playNotificationChime();
          }
        }
      )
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
          loadAddOns();
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "StoreSettings" },
        () => {
          // Handled via navbar sync
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "Voucher" },
        () => {
          // Realtime voucher sync
        }
      )
      .subscribe();

    const handleWindowFocus = () => {
      loadMenu();
      loadAddOns();
      loadDigitalOrders();
    };
    window.addEventListener("focus", handleWindowFocus);

    const unsubscribe = subscribePOSSync((type) => {
      if (type === "MENU_UPDATED") {
        setMenuItems(getStoredMenuItems());
        loadMenu();
      } else if (type === "ADDONS_UPDATED") {
        setAvailableAddOns(getStoredAddOns());
        loadAddOns();
      } else if (type === "TRANSACTION_UPDATED") {
        loadDigitalOrders();
      }
    });

    return () => {
      supabase.removeChannel(realtimeChannel);
      window.removeEventListener("focus", handleWindowFocus);
      unsubscribe();
    };
  }, []);

  // Continuous Alarm Loop: Repeat chime every 3s UNTIL cashier accepts orders (newOrdersCount === 0)
  useEffect(() => {
    if (newOrdersCount > 0) {
      const alarmInterval = setInterval(() => {
        warmUpAudioContext();
        playNotificationChime();
      }, 3000);
      return () => clearInterval(alarmInterval);
    }
  }, [newOrdersCount]);

  // Title Flashing Alert for Background Tabs (when cashier is on WhatsApp / another app)
  useEffect(() => {
    if (typeof window === "undefined") return;

    const originalTitle = "Kasir POS - Kedai Nyamleng";
    let titleInterval: NodeJS.Timeout | null = null;

    if (newOrdersCount > 0) {
      let isFlashing = false;
      titleInterval = setInterval(() => {
        isFlashing = !isFlashing;
        document.title = isFlashing
          ? `🚨 (${newOrdersCount}) PESANAN ONLINE BARU!`
          : `🔔 MOHON TERIMA PESANAN (${newOrdersCount})`;
      }, 1000);
    } else {
      document.title = originalTitle;
    }

    const handleFocus = () => {
      if (newOrdersCount === 0) {
        document.title = originalTitle;
      }
    };

    window.addEventListener("focus", handleFocus);

    return () => {
      if (titleInterval) clearInterval(titleInterval);
      document.title = originalTitle;
      window.removeEventListener("focus", handleFocus);
    };
  }, [newOrdersCount]);

  const loadDigitalOrders = async () => {
    try {
      // 1. Direct Supabase Query (Blazing Fast ~30ms)
      const { data: directData, error } = await supabase
        .from("Transaction")
        .select("*, items:TransactionItem(*)")
        .order("createdAt", { ascending: false });

      let transactions: Transaction[] = [];

      if (!error && Array.isArray(directData)) {
        transactions = directData as Transaction[];
      } else {
        // Fallback to API endpoint
        const res = await fetch(`/api/transactions?t=${Date.now()}`, { cache: "no-store" });
        if (res.ok) {
          const apiData = await res.json();
          if (Array.isArray(apiData)) transactions = apiData;
        }
      }

      if (!transactions || !Array.isArray(transactions)) return;

      // Filter all unconfirmed digital orders
      const pendingOrders = transactions.filter((t) => {
        const isDigitalUnconfirmed =
          t.orderNotes !== "KASIR_CONFIRMED" &&
          ((t.orderNumber && String(t.orderNumber).startsWith("KDN-")) || Boolean(t.customerEmail) || Boolean(t.customerPhone) || (Boolean(t.tableNumber) && t.tableNumber !== "-"));
        return (
          isDigitalUnconfirmed ||
          !t.orderStatus ||
          t.orderStatus === "NEW_ORDER" ||
          t.orderStatus === "PENDING"
        );
      });

      setDigitalOrders(transactions);
      setNewOrdersCount(pendingOrders.length);

      if (isFirstLoadRef.current) {
        transactions.forEach((t) => {
          if (t.id) knownTxIdsRef.current.add(t.id);
          if (t.orderNumber) knownTxIdsRef.current.add(t.orderNumber);
        });
        isFirstLoadRef.current = false;
        if (pendingOrders.length > 0) {
          playNotificationChime();
          showOrderPushNotification(pendingOrders[0]);
        }
        return;
      }

      // Check if brand new orders arrived that were not in knownTxIds
      const brandNew = pendingOrders.filter(
        (t) => !knownTxIdsRef.current.has(t.id) && !knownTxIdsRef.current.has(t.orderNumber)
      );

      if (brandNew.length > 0) {
        brandNew.forEach((t) => {
          if (t.id) knownTxIdsRef.current.add(t.id);
          if (t.orderNumber) knownTxIdsRef.current.add(t.orderNumber);
          showOrderPushNotification(t);
        });
        warmUpAudioContext();
        playNotificationChime();
      }
    } catch (err) {
      console.warn("Error fetching digital orders:", err);
    }
  };

  // Lightweight fallback interval (Every 5s) - Supabase WebSocket Stream handles instant real-time push
  useEffect(() => {
    const interval = setInterval(loadDigitalOrders, 5000);
    return () => clearInterval(interval);
  }, []);

  const totalItemsCount = items.reduce((sum, item) => sum + item.qty, 0);

  const handleConfirmPayment = async () => {
    const orderNumber = getNextOrderNumber();
    const subtotal = getSubtotal();
    const discountAmount = getDiscountAmount();
    const tax = getTaxAmount();
    const total = getTotal();
    const hppTotal = getHppTotal();
    const netProfit = getNetProfit();
    const paid = cashReceived || total;
    const changeAmount = getChange();

    const newTrx: Transaction = {
      id: `trx-${Date.now()}`,
      orderNumber,
      customerName: customerName || "Pelanggan",
      orderType,
      tableNumber: orderType === "dine-in" ? tableNumber : "-",
      subtotal,
      discountType: discountType || null,
      discountValue: discountValue || 0,
      discountAmount,
      tax,
      total,
      hppTotal,
      netProfit,
      cashReceived: paid,
      change: changeAmount,
      createdAt: new Date().toISOString(),
      orderStatus: "ORDER_FINISH",
      orderNotes: "KASIR_CONFIRMED",
      paymentStatus: "PAID",
      paymentMethod: "CASH",
      items: items.map((item) => {
        const addOnsExtra = (item.selectedAddOns || []).reduce((s, a) => s + (a.price || 0), 0);
        const addOnsHpp = (item.selectedAddOns || []).reduce((s, a) => s + (a.hpp || 0), 0);
        const addOnsText = (item.selectedAddOns || [])
          .map((a) => (a.name || "").replace(/[^\w\s()\-/,.]/g, "").replace(/\s+/g, " ").trim())
          .filter(Boolean)
          .join(", ");
        return {
          id: `item-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
          menuItemId: item.menuItem.id,
          nameSnapshot: item.menuItem.name,
          priceSnapshot: Number(item.menuItem.price) + addOnsExtra,
          hppSnapshot: Number(item.menuItem.hpp) + addOnsHpp,
          qty: item.qty,
          addOnsSnapshot: addOnsText || null,
        };
      }),
    };

    addTransaction(newTrx);

    fetch("/api/transactions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...newTrx, isPOSAdminCheckout: true }),
    }).catch((err) => console.warn("Failed to persist POS transaction:", err));

    setIsPaymentModalOpen(false);
    setCompletedTransaction(newTrx);
    setIsReceiptModalOpen(true);
  };

  const handlePrintReceipt = (trx: Transaction) => {
    setCompletedTransaction(trx);
    setIsReceiptModalOpen(true);
  };

  const handleUpdateOrderStatus = (trxId: string, status: "IN_PROCESSED" | "ORDER_FINISH" | "CANCELLED") => {
    setDigitalOrders((prev) =>
      prev.map((t) =>
        t.id === trxId || t.orderNumber === trxId
          ? { ...t, orderStatus: status, orderNotes: "KASIR_CONFIRMED" }
          : t
      )
    );

    fetch("/api/transactions", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: trxId, orderStatus: status }),
    }).catch((err) => console.warn("Failed to update status in DB:", err));
  };

  const handleSaveItemFromPOS = async (item: MenuItem) => {
    const updated = await saveMenuItemOptimistic(item, menuItems);
    setMenuItems(updated);
    setIsMenuModalOpen(false);
    setItemToEdit(null);
  };

  const handleCloseReceipt = () => {
    setIsReceiptModalOpen(false);
    setCompletedTransaction(null);
    if (items.length > 0) {
      clearCart();
      setMobileTab("menu");
    }
  };

  return (
    <div className="flex flex-col flex-1 min-h-0 space-y-2 h-full">
      {/* Streamlined Single-Row Header Bar (Compact & Responsive on Mobile) */}
      <div className="bg-card p-2 sm:p-2.5 rounded-2xl border border-border shadow-xs flex items-center justify-between gap-1.5 sm:gap-2 shrink-0 transition-colors">
        <div className="flex items-center gap-2 min-w-0">
          <div className="p-1.5 rounded-xl bg-primary text-primary-foreground font-black text-sm shrink-0">
            ⚡
          </div>
          <div className="min-w-0">
            <h1 className="text-xs sm:text-sm font-extrabold text-foreground truncate">
              Kasir POS Kedai Nyamleng
            </h1>
            <p className="text-[10px] text-muted-foreground hidden md:block truncate">
              Realtime POS, sinkronisasi pesanan digital &amp; thermal printing.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {/* Quick Add Menu Button */}
          <Button
            type="button"
            size="sm"
            onClick={() => {
              setItemToEdit(null);
              setIsMenuModalOpen(true);
            }}
            className="h-8 rounded-xl text-xs font-bold gap-1 cursor-pointer shadow-xs"
            title="Tambah Menu Baru"
          >
            <Plus className="w-3.5 h-3.5 stroke-[3]" />
            <span className="hidden sm:inline">+ Menu</span>
          </Button>

          {/* Quick Add-On Button */}
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setIsAddOnManagementOpen(true)}
            className="h-8 rounded-xl text-xs font-bold gap-1 cursor-pointer border-amber-500/40 text-amber-600 dark:text-amber-400 bg-amber-500/10 hover:bg-amber-500/20 shadow-xs"
            title="Kelola Add-On & Topping"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-500" />
            <span className="hidden sm:inline">Add-On</span>
          </Button>

          {/* Jam Operasional */}
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setIsStoreModalOpen(true)}
            className="h-8 rounded-xl text-xs font-bold gap-1 cursor-pointer border-emerald-500/40 text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 hover:bg-emerald-500/20 shadow-xs"
            title="Atur Jam Operasional Kedai"
          >
            <Clock className="w-3.5 h-3.5 text-emerald-500" />
            <span className="hidden sm:inline">Jam Toko</span>
          </Button>

          {/* Audio Alarm */}
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              unlockAudioContext();
              warmUpAudioContext();
              playNotificationChime();
              requestPushNotificationPermission();
            }}
            className="h-8 rounded-xl text-[11px] sm:text-xs font-bold gap-1 cursor-pointer"
            title="Aktifkan Audio Notifikasi"
          >
            <Volume2 className="w-3.5 h-3.5 text-emerald-500 animate-pulse" />
            <span className="hidden sm:inline">Audio</span>
          </Button>

          {/* Dedicated Incoming Digital Orders Trigger Button (Desktop View) */}
          <Button
            type="button"
            size="sm"
            variant={newOrdersCount > 0 ? "default" : "outline"}
            onClick={() => setIsOrdersDrawerOpen(true)}
            className={`hidden sm:flex h-8 rounded-xl text-xs font-bold gap-1.5 cursor-pointer ${
              newOrdersCount > 0
                ? "bg-amber-500 hover:bg-amber-600 text-slate-950 shadow-amber-500/25 animate-pulse"
                : ""
            }`}
          >
            <div className="relative">
              <Bell className="w-3.5 h-3.5 stroke-[2.5]" />
              {newOrdersCount > 0 && (
                <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-rose-600 ring-2 ring-white animate-ping" />
              )}
            </div>
            <span>Pesanan Online</span>
            <Badge
              variant={newOrdersCount > 0 ? "default" : "secondary"}
              className={`px-1.5 py-0 text-[10px] font-black h-4.5 ${
                newOrdersCount > 0 ? "bg-slate-950 text-amber-400" : ""
              }`}
            >
              {newOrdersCount > 0 ? `${newOrdersCount} Baru` : `${digitalOrders.length}`}
            </Badge>
          </Button>
        </div>
      </div>

      {/* Mobile Top View Switcher (100% Full Shadcn Tabs) */}
      <div className="lg:hidden shrink-0">
        <Tabs
          value={mobileTab}
          onValueChange={(val) => setMobileTab(val as "menu" | "cart" | "orders")}
          className="w-full"
        >
          <TabsList className="grid grid-cols-4 w-full h-11 p-1 bg-muted rounded-xl border border-border">
            <TabsTrigger
              value="menu"
              className="text-xs font-bold gap-1 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-xs rounded-lg transition-all"
            >
              <Utensils className="w-3.5 h-3.5 shrink-0" />
              <span>Menu</span>
            </TabsTrigger>

            <TabsTrigger
              value="cart"
              className="text-xs font-bold gap-1 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-xs rounded-lg transition-all relative"
            >
              <ShoppingCart className="w-3.5 h-3.5 shrink-0" />
              <span>Keranjang</span>
              {totalItemsCount > 0 && (
                <span className="px-1.5 py-0 text-[9px] font-black rounded-full bg-primary-foreground text-primary font-mono ml-0.5">
                  {totalItemsCount}
                </span>
              )}
            </TabsTrigger>

            <button
              type="button"
              onClick={() => setIsOrdersDrawerOpen(true)}
              className={`text-xs font-bold flex items-center justify-center gap-1 rounded-lg transition-all cursor-pointer h-full ${
                newOrdersCount > 0
                  ? "bg-amber-500 text-slate-950 font-black animate-pulse px-1"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Bell className="w-3.5 h-3.5 shrink-0" />
              <span>Pesanan</span>
              {newOrdersCount > 0 && (
                <span className="px-1 py-0 text-[9px] font-black rounded-full bg-slate-950 text-amber-400 font-mono">
                  {newOrdersCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setIsPrinterModalOpen(true)}
              className={`text-xs font-bold flex items-center justify-center gap-1 rounded-lg transition-all cursor-pointer h-full ${
                printerStatus.isConnected
                  ? "text-emerald-600 dark:text-emerald-400 font-extrabold"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Printer className="w-3.5 h-3.5 shrink-0" />
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  printerStatus.isConnected ? "bg-emerald-500 animate-pulse" : "bg-rose-500"
                }`}
              />
              <span>Printer</span>
            </button>
          </TabsList>
        </Tabs>
      </div>

      {/* Main Grid Container - Viewport-Lock Layout (Never Requires Zoom In / Zoom Out) */}
      <div className="min-h-0 flex-1 grid grid-cols-1 lg:grid-cols-12 gap-3 overflow-hidden pb-24 lg:pb-0">
        {/* Left Column: Menu Grid (7 cols desktop, 8 cols widescreen) */}
        <div
          className={`lg:col-span-7 xl:col-span-8 h-full min-h-0 overflow-hidden flex flex-col ${
            mobileTab === "menu" ? "block" : "hidden lg:flex"
          }`}
        >
          <MenuGrid
            items={menuItems}
            onSelectItem={(item) => {
              setSelectedMenuItemForAddOns(item);
              setIsAddOnPickerOpen(true);
            }}
            onEditItem={(item) => {
              setItemToEdit(item);
              setIsMenuModalOpen(true);
            }}
            onAddNewItem={() => {
              setItemToEdit(null);
              setIsMenuModalOpen(true);
            }}
            onToggleItemActive={async (item) => {
              const updatedItem = { ...item, isActive: !item.isActive };
              const updated = await saveMenuItemOptimistic(updatedItem, menuItems);
              setMenuItems(updated);
            }}
          />
        </div>

        {/* Right Column: Cart Section (5 cols desktop, 4 cols widescreen) */}
        <div
          className={`lg:col-span-5 xl:col-span-4 h-full min-h-0 overflow-hidden flex flex-col ${
            mobileTab === "cart" ? "block" : "hidden lg:flex"
          }`}
        >
          <CartSection onOpenPaymentModal={() => setIsPaymentModalOpen(true)} />
        </div>
      </div>

      {/* Mobile Floating Sticky Bottom Bar (Above BottomNav, No Collision) */}
      {items.length > 0 && mobileTab === "menu" && (
        <Card className="lg:hidden fixed bottom-18 left-2.5 right-2.5 z-30 bg-card/95 backdrop-blur-md text-card-foreground p-3 rounded-2xl border border-primary/30 shadow-2xl flex items-center justify-between animate-in slide-in-from-bottom duration-200">
          <div
            onClick={() => setMobileTab("cart")}
            className="flex items-center gap-2.5 cursor-pointer"
          >
            <div className="p-2 rounded-xl bg-primary/10 text-primary">
              <ShoppingCart className="w-4 h-4" />
            </div>
            <div>
              <span className="text-[10.5px] text-muted-foreground font-semibold block">
                {totalItemsCount} item dipilih
              </span>
              <span className="text-sm font-black text-primary font-mono">
                Rp {getTotal().toLocaleString("id-ID")}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setMobileTab("cart")}
              className="text-xs font-bold rounded-xl cursor-pointer"
            >
              Lihat
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => setIsPaymentModalOpen(true)}
              className="bg-primary hover:bg-primary/90 text-primary-foreground font-extrabold text-xs rounded-xl flex items-center gap-1.5 shadow-md active:scale-95 cursor-pointer"
            >
              <span>Bayar</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </div>
        </Card>
      )}

      {/* Quick Menu Form Modal (Core POS Menu Management) */}
      <MenuFormModal
        isOpen={isMenuModalOpen}
        itemToEdit={itemToEdit}
        onClose={() => {
          setIsMenuModalOpen(false);
          setItemToEdit(null);
        }}
        onSave={handleSaveItemFromPOS}
      />

      {/* Add-On Picker Modal (Triggered on Menu Item Selection) */}
      <AddOnPickerModal
        isOpen={isAddOnPickerOpen}
        menuItem={selectedMenuItemForAddOns}
        availableAddOns={availableAddOns}
        onConfirm={(item, selectedAddOns) => {
          addItem(item, selectedAddOns);
          setIsAddOnPickerOpen(false);
          setSelectedMenuItemForAddOns(null);
        }}
        onDirectAdd={(item) => {
          addItem(item);
          setIsAddOnPickerOpen(false);
          setSelectedMenuItemForAddOns(null);
        }}
        onClose={() => {
          setIsAddOnPickerOpen(false);
          setSelectedMenuItemForAddOns(null);
        }}
      />

      {/* Add-On Management Modal (Core POS Toppings Management) */}
      <AddOnManagementModal
        isOpen={isAddOnManagementOpen}
        onClose={() => {
          setIsAddOnManagementOpen(false);
          setAvailableAddOns(getStoredAddOns());
        }}
      />

      {/* Payment Dialog */}
      <PaymentModal
        isOpen={isPaymentModalOpen}
        onClose={() => setIsPaymentModalOpen(false)}
        onConfirmPayment={handleConfirmPayment}
      />

      {/* Receipt & Thermal Print Dialog */}
      <ReceiptModal
        transaction={completedTransaction}
        isOpen={isReceiptModalOpen}
        onClose={handleCloseReceipt}
      />

      {/* Dedicated Incoming Digital Orders List Drawer Panel */}
      <IncomingOrdersDrawer
        isOpen={isOrdersDrawerOpen}
        orders={digitalOrders}
        onClose={() => setIsOrdersDrawerOpen(false)}
        onRefresh={loadDigitalOrders}
        onPrintReceipt={handlePrintReceipt}
        onUpdateStatus={handleUpdateOrderStatus}
      />

      {/* Store Operational Hours & Status Modal */}
      <StoreOperationalModal
        isOpen={isStoreModalOpen}
        onClose={() => setIsStoreModalOpen(false)}
      />

      {/* Universal Printer Connection Modal */}
      <PrinterModal
        isOpen={isPrinterModalOpen}
        onClose={() => setIsPrinterModalOpen(false)}
      />
    </div>
  );
}
