import { create } from "zustand";
import { CartItem, MenuItem, Voucher, AddOn } from "@/types";

const HELD_ORDERS_STORAGE_KEY = "kn_pos_held_orders_v1";

export interface HeldOrder {
  id: string;
  label: string;
  customerName: string;
  orderType: "dine-in" | "takeaway";
  tableNumber: string;
  items: CartItem[];
  discountType: "percent" | "fixed" | null;
  discountValue: number;
  appliedVoucher: Voucher | null;
  total: number;
  itemCount: number;
  heldAt: string;
}

function getCartItemId(menuItem: MenuItem, selectedAddOns?: AddOn[]): string {
  if (!selectedAddOns || selectedAddOns.length === 0) {
    return menuItem.id;
  }
  const addOnIds = selectedAddOns.map((a) => a.id).sort().join("_");
  return `${menuItem.id}__${addOnIds}`;
}

function readHeldOrdersFromStorage(): HeldOrder[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(HELD_ORDERS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as HeldOrder[]) : [];
  } catch {
    return [];
  }
}

function writeHeldOrdersToStorage(orders: HeldOrder[]) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(HELD_ORDERS_STORAGE_KEY, JSON.stringify(orders));
  } catch {
    // Ignore storage quota errors
  }
}

interface CartState {
  items: CartItem[];
  customerName: string;
  orderType: "dine-in" | "takeaway";
  tableNumber: string;
  discountType: "percent" | "fixed" | null;
  discountValue: number;
  appliedVoucher: Voucher | null;
  cashReceived: number;
  heldOrders: HeldOrder[];

  addItem: (item: MenuItem, selectedAddOns?: AddOn[]) => void;
  decrementMenuItem: (menuItemId: string) => void;
  removeItem: (cartItemIdOrMenuId: string) => void;
  updateQty: (cartItemIdOrMenuId: string, qty: number) => void;
  updateNotes: (cartItemIdOrMenuId: string, notes: string) => void;
  setCustomerName: (name: string) => void;
  setOrderType: (type: "dine-in" | "takeaway") => void;
  setTableNumber: (table: string) => void;
  setDiscount: (type: "percent" | "fixed" | null, value: number) => void;
  setVoucher: (voucher: Voucher | null, calculatedDiscountAmount?: number) => void;
  setCashReceived: (amount: number) => void;
  clearCart: () => void;

  hydrateHeldOrders: () => void;
  holdCurrentOrder: () => HeldOrder | null;
  resumeHeldOrder: (heldId: string) => HeldOrder | null;
  deleteHeldOrder: (heldId: string) => void;

  getSubtotal: () => number;
  getHppTotal: () => number;
  getDiscountAmount: () => number;
  getTaxAmount: () => number;
  getTotal: () => number;
  getNetProfit: () => number;
  getChange: () => number;
}

export const useCartStore = create<CartState>((set, get) => ({
  items: [],
  customerName: "",
  orderType: "takeaway",
  tableNumber: "-",
  discountType: null,
  discountValue: 0,
  appliedVoucher: null,
  cashReceived: 0,
  heldOrders: [],

  addItem: (item: MenuItem, selectedAddOns?: AddOn[]) => {
    const lineId = getCartItemId(item, selectedAddOns);
    set((state) => {
      const existingIndex = state.items.findIndex(
        (i) => (i.id || i.menuItem.id) === lineId
      );
      if (existingIndex > -1) {
        const updated = [...state.items];
        updated[existingIndex] = {
          ...updated[existingIndex],
          qty: updated[existingIndex].qty + 1,
        };
        return { items: updated };
      }
      return {
        items: [
          ...state.items,
          {
            id: lineId,
            menuItem: item,
            qty: 1,
            selectedAddOns: selectedAddOns ? [...selectedAddOns] : [],
          },
        ],
      };
    });
  },

  decrementMenuItem: (menuItemId: string) => {
    set((state) => {
      // Find the last matching line item for this menuItemId so add-on variants decrement naturally
      let targetIdx = -1;
      for (let i = state.items.length - 1; i >= 0; i--) {
        if (state.items[i].menuItem.id === menuItemId) {
          targetIdx = i;
          break;
        }
      }
      if (targetIdx === -1) return state;

      const target = state.items[targetIdx];
      if (target.qty <= 1) {
        return {
          items: state.items.filter((_, idx) => idx !== targetIdx),
        };
      }
      const updated = [...state.items];
      updated[targetIdx] = { ...target, qty: target.qty - 1 };
      return { items: updated };
    });
  },

  removeItem: (cartItemIdOrMenuId: string) => {
    set((state) => ({
      items: state.items.filter(
        (i) =>
          (i.id || i.menuItem.id) !== cartItemIdOrMenuId &&
          i.menuItem.id !== cartItemIdOrMenuId
      ),
    }));
  },

  updateQty: (cartItemIdOrMenuId: string, qty: number) => {
    set((state) => {
      if (qty <= 0) {
        return {
          items: state.items.filter(
            (i) =>
              (i.id || i.menuItem.id) !== cartItemIdOrMenuId &&
              i.menuItem.id !== cartItemIdOrMenuId
          ),
        };
      }
      return {
        items: state.items.map((i) =>
          (i.id || i.menuItem.id) === cartItemIdOrMenuId ||
          i.menuItem.id === cartItemIdOrMenuId
            ? { ...i, qty }
            : i
        ),
      };
    });
  },

  updateNotes: (cartItemIdOrMenuId: string, notes: string) => {
    set((state) => ({
      items: state.items.map((i) =>
        (i.id || i.menuItem.id) === cartItemIdOrMenuId ||
        i.menuItem.id === cartItemIdOrMenuId
          ? { ...i, notes }
          : i
      ),
    }));
  },

  setCustomerName: (name: string) => set({ customerName: name }),
  setOrderType: (type: "dine-in" | "takeaway") => set({ orderType: type }),
  setTableNumber: (table: string) => set({ tableNumber: table }),

  setDiscount: (type: "percent" | "fixed" | null, value: number) =>
    set({ discountType: type, discountValue: value, appliedVoucher: null }),

  setVoucher: (voucher: Voucher | null, calculatedDiscountAmount?: number) => {
    if (!voucher) {
      set({ appliedVoucher: null, discountType: null, discountValue: 0 });
      return;
    }

    if (voucher.discountType === "percent") {
      set({
        appliedVoucher: voucher,
        discountType: "percent",
        discountValue: voucher.discountValue,
      });
    } else {
      set({
        appliedVoucher: voucher,
        discountType: "fixed",
        discountValue: calculatedDiscountAmount || voucher.discountValue,
      });
    }
  },

  setCashReceived: (amount: number) => set({ cashReceived: amount }),

  clearCart: () =>
    set({
      items: [],
      customerName: "",
      orderType: "takeaway",
      tableNumber: "-",
      discountType: null,
      discountValue: 0,
      appliedVoucher: null,
      cashReceived: 0,
    }),

  hydrateHeldOrders: () => {
    const stored = readHeldOrdersFromStorage();
    set({ heldOrders: stored });
  },

  holdCurrentOrder: () => {
    const state = get();
    if (state.items.length === 0) return null;

    const total = state.getTotal();
    const itemCount = state.items.reduce((sum, i) => sum + i.qty, 0);
    const label =
      state.customerName.trim() ||
      (state.orderType === "dine-in" && state.tableNumber && state.tableNumber !== "-"
        ? `Meja ${state.tableNumber}`
        : `Bill #${state.heldOrders.length + 1}`);

    const held: HeldOrder = {
      id: `hold-${Date.now()}`,
      label,
      customerName: state.customerName,
      orderType: state.orderType,
      tableNumber: state.tableNumber,
      items: state.items.map((it) => ({
        ...it,
        selectedAddOns: it.selectedAddOns ? [...it.selectedAddOns] : [],
      })),
      discountType: state.discountType,
      discountValue: state.discountValue,
      appliedVoucher: state.appliedVoucher,
      total,
      itemCount,
      heldAt: new Date().toISOString(),
    };

    const nextHeld = [held, ...state.heldOrders].slice(0, 15);
    writeHeldOrdersToStorage(nextHeld);

    set({
      heldOrders: nextHeld,
      items: [],
      customerName: "",
      orderType: "takeaway",
      tableNumber: "-",
      discountType: null,
      discountValue: 0,
      appliedVoucher: null,
      cashReceived: 0,
    });

    return held;
  },

  resumeHeldOrder: (heldId: string) => {
    const state = get();
    const target = state.heldOrders.find((h) => h.id === heldId);
    if (!target) return null;

    // If current cart has items, auto-hold it first so nothing is lost
    let nextHeld = state.heldOrders.filter((h) => h.id !== heldId);
    if (state.items.length > 0) {
      const currentTotal = state.getTotal();
      const currentCount = state.items.reduce((sum, i) => sum + i.qty, 0);
      const currentLabel =
        state.customerName.trim() ||
        (state.orderType === "dine-in" && state.tableNumber && state.tableNumber !== "-"
          ? `Meja ${state.tableNumber}`
          : `Bill Aktif`);
      const autoHeld: HeldOrder = {
        id: `hold-${Date.now()}-swap`,
        label: currentLabel,
        customerName: state.customerName,
        orderType: state.orderType,
        tableNumber: state.tableNumber,
        items: state.items.map((it) => ({
          ...it,
          selectedAddOns: it.selectedAddOns ? [...it.selectedAddOns] : [],
        })),
        discountType: state.discountType,
        discountValue: state.discountValue,
        appliedVoucher: state.appliedVoucher,
        total: currentTotal,
        itemCount: currentCount,
        heldAt: new Date().toISOString(),
      };
      nextHeld = [autoHeld, ...nextHeld].slice(0, 15);
    }

    writeHeldOrdersToStorage(nextHeld);

    set({
      heldOrders: nextHeld,
      items: target.items,
      customerName: target.customerName,
      orderType: target.orderType,
      tableNumber: target.tableNumber,
      discountType: target.discountType,
      discountValue: target.discountValue,
      appliedVoucher: target.appliedVoucher,
      cashReceived: 0,
    });

    return target;
  },

  deleteHeldOrder: (heldId: string) => {
    const nextHeld = get().heldOrders.filter((h) => h.id !== heldId);
    writeHeldOrdersToStorage(nextHeld);
    set({ heldOrders: nextHeld });
  },

  getSubtotal: () => {
    const { items } = get();
    return items.reduce((sum, item) => {
      const addOnsTotal = (item.selectedAddOns || []).reduce(
        (aSum, a) => aSum + Number(a.price || 0),
        0
      );
      return sum + (Number(item.menuItem.price) + addOnsTotal) * item.qty;
    }, 0);
  },

  getHppTotal: () => {
    const { items } = get();
    return items.reduce((sum, item) => {
      const addOnsHpp = (item.selectedAddOns || []).reduce(
        (aSum, a) => aSum + Number(a.hpp || 0),
        0
      );
      return sum + (Number(item.menuItem.hpp) + addOnsHpp) * item.qty;
    }, 0);
  },

  getDiscountAmount: () => {
    const { discountType, discountValue, appliedVoucher } = get();
    const subtotal = get().getSubtotal();
    if (!discountType || discountValue <= 0) return 0;
    if (discountType === "percent") {
      let calc = Math.round((subtotal * Math.min(discountValue, 100)) / 100);
      if (appliedVoucher?.maxDiscount && calc > appliedVoucher.maxDiscount) {
        calc = appliedVoucher.maxDiscount;
      }
      return calc;
    }
    return Math.min(discountValue, subtotal);
  },

  getTaxAmount: () => {
    return 0; // PB1 10% dihapus total (Bebas Pajak UMKM)
  },

  getTotal: () => {
    const subtotal = get().getSubtotal();
    const discount = get().getDiscountAmount();
    return Math.max(0, subtotal - discount);
  },

  getNetProfit: () => {
    const subtotal = get().getSubtotal();
    const discount = get().getDiscountAmount();
    const hpp = get().getHppTotal();
    return Math.max(0, subtotal - discount) - hpp;
  },

  getChange: () => {
    const { cashReceived } = get();
    const total = get().getTotal();
    return Math.max(0, cashReceived - total);
  },
}));
