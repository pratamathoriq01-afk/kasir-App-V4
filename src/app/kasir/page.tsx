"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { MenuItem, Transaction, AddOn } from "@/types";
import {
  fetchMenuItemsFromDB,
  getStoredMenuItems,
  saveMenuItemOptimistic,
  addTransaction,
  getStoredTransactions,
  saveTransactions,
  getNextOrderNumber,
  subscribePOSSync,
  fetchAddOnsFromDB,
  getStoredAddOns,
} from "@/lib/data-service";
import { supabase } from "@/lib/supabase";
import { isDemoMode } from "@/lib/demo-mode";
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
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  ArrowRight,
  ShoppingCart,
  UtensilsCrossed,
} from "lucide-react";
import { toast } from "sonner";

export default function KasirPage() {
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [availableAddOns, setAvailableAddOns] = useState<AddOn[]>([]);
  const [isLoadingMenu, setIsLoadingMenu] = useState<boolean>(true);

  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState<boolean>(false);
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState<boolean>(false);
  const [completedTransaction, setCompletedTransaction] =
    useState<Transaction | null>(null);

  const [isMenuModalOpen, setIsMenuModalOpen] = useState<boolean>(false);
  const [itemToEdit, setItemToEdit] = useState<MenuItem | null>(null);
  const [isStoreModalOpen, setIsStoreModalOpen] = useState<boolean>(false);

  const [selectedMenuItemForAddOns, setSelectedMenuItemForAddOns] =
    useState<MenuItem | null>(null);
  const [isAddOnPickerOpen, setIsAddOnPickerOpen] = useState<boolean>(false);
  const [isAddOnManagementOpen, setIsAddOnManagementOpen] =
    useState<boolean>(false);

  const [digitalOrders, setDigitalOrders] = useState<Transaction[]>([]);
  const [isOrdersDrawerOpen, setIsOrdersDrawerOpen] = useState<boolean>(false);
  const [newOrdersCount, setNewOrdersCount] = useState<number>(0);
  const knownTxIdsRef = useRef<Set<string>>(new Set());
  const isFirstLoadRef = useRef<boolean>(true);

  const [mobileTab, setMobileTab] = useState<"menu" | "cart">("menu");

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

  const loadMenu = useCallback(() => {
    fetchMenuItemsFromDB()
      .then((loaded) => setMenuItems(loaded))
      .finally(() => setIsLoadingMenu(false));
  }, []);

  const loadAddOns = useCallback(() => {
    fetchAddOnsFromDB().then((loaded) => setAvailableAddOns(loaded));
  }, []);

  const loadDigitalOrders = useCallback(async () => {
    try {
      let transactions: Transaction[] = [];

      if (isDemoMode()) {
        transactions = getStoredTransactions();
      } else {
        const { data: directData, error } = await supabase
          .from("Transaction")
          .select("*, items:TransactionItem(*)")
          .order("createdAt", { ascending: false });

        if (!error && Array.isArray(directData)) {
          transactions = directData as Transaction[];
        } else {
          const res = await fetch(`/api/transactions?t=${Date.now()}`, {
            cache: "no-store",
          });
          if (res.ok) {
            const apiData = await res.json();
            if (Array.isArray(apiData)) transactions = apiData;
          }
        }
      }

      if (!transactions || !Array.isArray(transactions)) return;

      const pendingOrders = transactions.filter((t) => {
        const isDigitalUnconfirmed =
          t.orderNotes !== "KASIR_CONFIRMED" &&
          ((t.orderNumber && String(t.orderNumber).startsWith("KDN-")) ||
            Boolean(t.customerEmail) ||
            Boolean(t.customerPhone) ||
            (Boolean(t.tableNumber) && t.tableNumber !== "-"));
        return (
          isDigitalUnconfirmed ||
          !t.orderStatus ||
          t.orderStatus === "NEW_ORDER" ||
          t.orderStatus === "PENDING"
        );
      });

      setDigitalOrders(transactions);
      setNewOrdersCount(pendingOrders.length);

      // Compute Today's Shift KPIs for Live Topbar Mini-Ticker
      const now = new Date();
      const todayCompleted = transactions.filter((t) => {
        if ((t.orderStatus || "").toUpperCase() === "CANCELLED") return false;
        const d = new Date(t.createdAt);
        return (
          d.getDate() === now.getDate() &&
          d.getMonth() === now.getMonth() &&
          d.getFullYear() === now.getFullYear()
        );
      });
      const todayRevenue = todayCompleted.reduce(
        (sum, t) => sum + Number(t.total || 0),
        0
      );

      window.dispatchEvent(
        new CustomEvent("kn-online-orders-count", {
          detail: {
            newCount: pendingOrders.length,
            totalCount: transactions.length,
          },
        })
      );

      window.dispatchEvent(
        new CustomEvent("kn-shift-today-summary", {
          detail: {
            count: todayCompleted.length,
            revenue: todayRevenue,
          },
        })
      );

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

      const brandNew = pendingOrders.filter(
        (t) =>
          !knownTxIdsRef.current.has(t.id) &&
          !knownTxIdsRef.current.has(t.orderNumber)
      );

      if (brandNew.length > 0) {
        brandNew.forEach((t) => {
          if (t.id) knownTxIdsRef.current.add(t.id);
          if (t.orderNumber) knownTxIdsRef.current.add(t.orderNumber);
          showOrderPushNotification(t);
          toast.info(`Pesanan Online Masuk: ${t.orderNumber}`, {
            description: `${t.customerName || "Pelanggan"} • Rp ${Number(
              t.total || 0
            ).toLocaleString("id-ID")}`,
            action: {
              label: "Lihat Antrean",
              onClick: () => setIsOrdersDrawerOpen(true),
            },
          });
        });
        warmUpAudioContext();
        playNotificationChime();
      }
    } catch (err) {
      console.warn("Error fetching digital orders:", err);
    }
  }, []);

  // Hydrate cached menu & add-ons via rAF (React 19 Compiler compliant)
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      const cached = getStoredMenuItems();
      if (cached.length > 0) {
        setMenuItems(cached);
        setIsLoadingMenu(false);
      }
      setAvailableAddOns(getStoredAddOns());
    });
    return () => cancelAnimationFrame(id);
  }, []);

  // Listen for Topbar / BottomNav "Pesanan Online" button click & URL ?orders=1
  useEffect(() => {
    const openDrawer = () => setIsOrdersDrawerOpen(true);
    window.addEventListener("kn-open-online-orders", openDrawer);

    if (
      typeof window !== "undefined" &&
      new URLSearchParams(window.location.search).get("orders") === "1"
    ) {
      requestAnimationFrame(() => setIsOrdersDrawerOpen(true));
    }

    return () => window.removeEventListener("kn-open-online-orders", openDrawer);
  }, []);

  // Enterprise Keyboard Shortcut: F2 -> Open Payment Modal
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "F2") {
        e.preventDefault();
        if (items.length > 0 && !isPaymentModalOpen && !isReceiptModalOpen) {
          setIsPaymentModalOpen(true);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [items.length, isPaymentModalOpen, isReceiptModalOpen]);

  // Core Supabase Realtime WebSocket Connection
  useEffect(() => {
    loadMenu();
    loadAddOns();
    const initialOrderTimer = setTimeout(() => {
      void loadDigitalOrders();
    }, 0);
    unlockAudioContext();
    requestPushNotificationPermission();

    const realtimeChannel = isDemoMode()
      ? null
      : supabase
          .channel("kasir_realtime_orders_stream")
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "Transaction" },
            (payload) => {
              void loadDigitalOrders();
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
              // Handled by AppShell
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
      void loadDigitalOrders();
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
        void loadDigitalOrders();
      }
    });

    return () => {
      clearTimeout(initialOrderTimer);
      if (realtimeChannel) supabase.removeChannel(realtimeChannel);
      window.removeEventListener("focus", handleWindowFocus);
      unsubscribe();
    };
  }, [loadMenu, loadAddOns, loadDigitalOrders]);

  // Continuous alarm loop until new orders are accepted
  useEffect(() => {
    if (newOrdersCount > 0) {
      const alarmInterval = setInterval(() => {
        warmUpAudioContext();
        playNotificationChime();
      }, 3000);
      return () => clearInterval(alarmInterval);
    }
  }, [newOrdersCount]);

  // Title flashing alert for background tabs
  useEffect(() => {
    if (typeof window === "undefined") return;

    const originalTitle = "Kasir POS — Kedai Nyamleng";
    let titleInterval: NodeJS.Timeout | null = null;

    if (newOrdersCount > 0) {
      let isFlashing = false;
      titleInterval = setInterval(() => {
        isFlashing = !isFlashing;
        document.title = isFlashing
          ? `(${newOrdersCount}) Pesanan Online Baru — Kedai Nyamleng`
          : `Mohon Terima Pesanan (${newOrdersCount}) — POS`;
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

  // Fallback polling every 5s alongside Supabase WebSocket
  useEffect(() => {
    const interval = setInterval(() => {
      void loadDigitalOrders();
    }, 5000);
    return () => clearInterval(interval);
  }, [loadDigitalOrders]);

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
        const addOnsExtra = (item.selectedAddOns || []).reduce(
          (s, a) => s + (a.price || 0),
          0
        );
        const addOnsHpp = (item.selectedAddOns || []).reduce(
          (s, a) => s + (a.hpp || 0),
          0
        );
        const addOnsText = (item.selectedAddOns || [])
          .map((a) =>
            (a.name || "")
              .replace(/[^\w\s()\-/,.]/g, "")
              .replace(/\s+/g, " ")
              .trim()
          )
          .filter(Boolean)
          .join(", ");
        const noteText = item.notes ? item.notes.trim() : "";
        const combinedSnapshot = [
          addOnsText,
          noteText ? `Catatan: ${noteText}` : "",
        ]
          .filter(Boolean)
          .join(" | ");
        return {
          id: `item-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
          menuItemId: item.menuItem.id,
          nameSnapshot: item.menuItem.name,
          priceSnapshot: Number(item.menuItem.price) + addOnsExtra,
          hppSnapshot: Number(item.menuItem.hpp) + addOnsHpp,
          qty: item.qty,
          addOnsSnapshot: combinedSnapshot || null,
        };
      }),
    };

    addTransaction(newTrx);

    if (!isDemoMode()) {
      fetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...newTrx, isPOSAdminCheckout: true }),
      }).catch((err) => console.warn("Failed to persist POS transaction:", err));
    }

    setIsPaymentModalOpen(false);
    setCompletedTransaction(newTrx);
    setIsReceiptModalOpen(true);
    toast.success(`Transaksi ${orderNumber} berhasil dibayar`, {
      description: `Total Rp ${total.toLocaleString("id-ID")} • Siap cetak struk.`,
    });
  };

  const handlePrintReceipt = (trx: Transaction) => {
    setCompletedTransaction(trx);
    setIsReceiptModalOpen(true);
  };

  const handleUpdateOrderStatus = (
    trxId: string,
    status: "IN_PROCESSED" | "ORDER_FINISH" | "CANCELLED"
  ) => {
    setDigitalOrders((prev) => {
      const next = prev.map((t) =>
        t.id === trxId || t.orderNumber === trxId
          ? { ...t, orderStatus: status, orderNotes: "KASIR_CONFIRMED" }
          : t
      );
      if (isDemoMode()) {
        saveTransactions(next);
      }
      return next;
    });

    if (!isDemoMode()) {
      fetch("/api/transactions", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: trxId, orderStatus: status }),
      }).catch((err) => console.warn("Failed to update status in DB:", err));
    }
  };

  const handleSaveItemFromPOS = async (item: MenuItem) => {
    const updated = await saveMenuItemOptimistic(item, menuItems);
    setMenuItems(updated);
    setIsMenuModalOpen(false);
    setItemToEdit(null);
    toast.success(`Menu "${item.name}" tersimpan & tersinkronisasi`);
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
    <div className="flex flex-col flex-1 min-h-0 gap-2.5 h-full lg:overflow-hidden">
      {/* Clean Mobile 2-Tab View Switcher (No duplicated Printer/Online controls) */}
      <div className="lg:hidden shrink-0">
        <Tabs
          value={mobileTab}
          onValueChange={(val) => setMobileTab(val as "menu" | "cart")}
          className="w-full"
        >
          <TabsList className="grid grid-cols-2 w-full h-10 p-1 bg-surface-muted rounded-xl border border-border-warm">
            <TabsTrigger
              value="menu"
              className="text-xs font-semibold gap-1.5 data-[state=active]:bg-[#181412] data-[state=active]:text-white dark:data-[state=active]:bg-brand-500 rounded-lg transition-all cursor-pointer"
            >
              <UtensilsCrossed
                className="w-3.5 h-3.5 shrink-0"
                strokeWidth={1.85}
              />
              <span>Katalog Menu</span>
            </TabsTrigger>

            <TabsTrigger
              value="cart"
              className="text-xs font-semibold gap-1.5 data-[state=active]:bg-[#181412] data-[state=active]:text-white dark:data-[state=active]:bg-brand-500 rounded-lg transition-all relative cursor-pointer"
            >
              <ShoppingCart
                className="w-3.5 h-3.5 shrink-0"
                strokeWidth={1.85}
              />
              <span>Struk Pesanan</span>
              {totalItemsCount > 0 && (
                <span className="px-1.5 py-0.5 text-[9.5px] font-bold rounded-full bg-brand-500 text-white tabular-nums">
                  {totalItemsCount}
                </span>
              )}
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {/* Main Split Workspace — Dual Independent-Scroll Viewport-Locked Panes on Desktop, Optimized Mobile Flow */}
      <div className="min-h-0 flex-1 flex flex-col lg:flex-row gap-4 lg:overflow-hidden">
        <div
          className={`flex-1 min-w-0 lg:h-full min-h-0 lg:overflow-hidden flex flex-col ${
            mobileTab === "menu" ? "flex" : "hidden lg:flex"
          }`}
        >
          <MenuGrid
            items={menuItems}
            isLoading={isLoadingMenu}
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
            onOpenAddOnManagement={() => setIsAddOnManagementOpen(true)}
            onTestAudio={() => {
              unlockAudioContext();
              warmUpAudioContext();
              playNotificationChime();
              requestPushNotificationPermission();
              toast.success("Audio alarm & notifikasi order aktif");
            }}
            onToggleItemActive={async (item) => {
              const updatedItem = { ...item, isActive: !item.isActive };
              const updated = await saveMenuItemOptimistic(
                updatedItem,
                menuItems
              );
              setMenuItems(updated);
              toast.success(
                updatedItem.isActive
                  ? `"${item.name}" kembali tersedia`
                  : `"${item.name}" ditandai habis`
              );
            }}
          />
        </div>

        <div
          className={`w-full lg:w-[392px] xl:w-[416px] shrink-0 h-[calc(100dvh-188px)] lg:h-full min-h-0 overflow-hidden flex flex-col ${
            mobileTab === "cart" ? "flex" : "hidden lg:flex"
          }`}
        >
          <CartSection
            onOpenPaymentModal={() => setIsPaymentModalOpen(true)}
          />
        </div>
      </div>

      {/* Mobile Floating Sticky Checkout Bar */}
      {items.length > 0 && mobileTab === "menu" && (
        <div className="lg:hidden fixed bottom-[72px] left-3 right-3 z-30 bg-[#181412] text-white p-3 rounded-2xl border border-[#302924] shadow-ambient-lg flex items-center justify-between">
          <div
            onClick={() => setMobileTab("cart")}
            className="flex items-center gap-2.5 cursor-pointer"
          >
            <div className="p-2 rounded-xl bg-brand-500 text-white">
              <ShoppingCart className="w-4 h-4" strokeWidth={2} />
            </div>
            <div>
              <span className="text-[11px] text-[#B6ADA5] font-medium block tabular-nums">
                {totalItemsCount} item dipilih
              </span>
              <span className="font-heading text-sm font-bold text-white tabular-nums">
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
              className="text-xs font-semibold rounded-xl bg-white/10 border-white/15 text-white hover:bg-white/20 cursor-pointer"
            >
              Struk
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => setIsPaymentModalOpen(true)}
              className="bg-brand-500 hover:bg-brand-600 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 shadow-sm active:scale-95 cursor-pointer"
            >
              <span>Bayar</span>
              <ArrowRight className="w-3.5 h-3.5" strokeWidth={2.2} />
            </Button>
          </div>
        </div>
      )}

      {/* Modals & Drawers */}
      <MenuFormModal
        isOpen={isMenuModalOpen}
        itemToEdit={itemToEdit}
        onClose={() => {
          setIsMenuModalOpen(false);
          setItemToEdit(null);
        }}
        onSave={handleSaveItemFromPOS}
      />

      <AddOnPickerModal
        isOpen={isAddOnPickerOpen}
        menuItem={selectedMenuItemForAddOns}
        availableAddOns={availableAddOns}
        onConfirm={(item, selectedAddOns) => {
          addItem(item, selectedAddOns);
          setIsAddOnPickerOpen(false);
          setSelectedMenuItemForAddOns(null);
          toast.success(`${item.name} masuk ke struk`, {
            description:
              selectedAddOns.length > 0
                ? selectedAddOns.map((a) => a.name).join(", ")
                : undefined,
          });
        }}
        onDirectAdd={(item) => {
          addItem(item);
          setIsAddOnPickerOpen(false);
          setSelectedMenuItemForAddOns(null);
          toast.success(`${item.name} masuk ke struk`);
        }}
        onClose={() => {
          setIsAddOnPickerOpen(false);
          setSelectedMenuItemForAddOns(null);
        }}
      />

      <AddOnManagementModal
        isOpen={isAddOnManagementOpen}
        onClose={() => {
          setIsAddOnManagementOpen(false);
          setAvailableAddOns(getStoredAddOns());
        }}
      />

      <PaymentModal
        isOpen={isPaymentModalOpen}
        onClose={() => setIsPaymentModalOpen(false)}
        onConfirmPayment={handleConfirmPayment}
      />

      <ReceiptModal
        transaction={completedTransaction}
        isOpen={isReceiptModalOpen}
        onClose={handleCloseReceipt}
      />

      <IncomingOrdersDrawer
        isOpen={isOrdersDrawerOpen}
        orders={digitalOrders}
        onClose={() => setIsOrdersDrawerOpen(false)}
        onRefresh={() => void loadDigitalOrders()}
        onPrintReceipt={handlePrintReceipt}
        onUpdateStatus={handleUpdateOrderStatus}
      />

      <StoreOperationalModal
        isOpen={isStoreModalOpen}
        onClose={() => setIsStoreModalOpen(false)}
      />
    </div>
  );
}
