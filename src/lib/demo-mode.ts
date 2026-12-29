import { MenuItem, Transaction, Voucher, AddOn, StoreSettings } from "@/types";

const DEMO_SESSION_KEY = "servecore_demo_mode_active";

export const DEMO_STORAGE_KEYS = {
  menu: "servecore_demo_menu_v1",
  addons: "servecore_demo_addons_v1",
  categories: "servecore_demo_categories_v1",
  transactions: "servecore_demo_transactions_v1",
  vouchers: "servecore_demo_vouchers_v1",
  settings: "servecore_demo_settings_v1",
} as const;

/**
 * Checks whether the current browser session is running in isolated Demo Mode (`?demo=true`).
 * Persists in sessionStorage so navigating between /kasir, /menu, and /laporan stays safely isolated.
 */
export function isDemoMode(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const params = new URLSearchParams(window.location.search);
    const param = params.get("demo");
    if (param === "true" || param === "1") {
      window.sessionStorage.setItem(DEMO_SESSION_KEY, "true");
      return true;
    }
    if (param === "false" || param === "0") {
      window.sessionStorage.removeItem(DEMO_SESSION_KEY);
      return false;
    }
    return window.sessionStorage.getItem(DEMO_SESSION_KEY) === "true";
  } catch {
    return false;
  }
}

export const DEMO_STORE_SETTINGS: StoreSettings = {
  id: "default",
  storeName: "Kedai Nusantara (Demo)",
  address: "Jl. Contoh Simulasi No. 10, Kota Malang, Jawa Timur",
  whatsapp: "081200000000",
  city: "Kota Malang",
  province: "Jawa Timur",
  isOpen: true,
  openTime: "08:00",
  closeTime: "22:00",
  isAutoSchedule: false,
  closedReason: "Mode Simulasi Demo selalu buka 24 jam.",
};

export const DEMO_CATEGORIES = [
  "Paket Hemat",
  "Menu Utama",
  "Cemilan & Snack",
  "Menu Minuman",
];

export const DEMO_MENU_ITEMS: MenuItem[] = [
  {
    id: "demo-menu-1",
    name: "Ayam Geprek Sambal Matah",
    category: "Menu Utama",
    price: 24000,
    hpp: 10450,
    taxPercent: 0,
    description: "Ayam crispy fillet dengan sambal matah segar & nasi pulen.",
    icon: "🍗",
    isActive: true,
  },
  {
    id: "demo-menu-2",
    name: "Paket Hemat Geprek + Es Teh",
    category: "Paket Hemat",
    price: 27000,
    hpp: 11850,
    taxPercent: 0,
    description: "Bundling best seller Ayam Geprek + Es Teh Manis.",
    icon: "🍱",
    isActive: true,
  },
  {
    id: "demo-menu-3",
    name: "Rice Bowl Beef Teriyaki",
    category: "Menu Utama",
    price: 32000,
    hpp: 15200,
    taxPercent: 0,
    description: "Irisan daging sapi saus teriyaki gurih manis & telur omega.",
    icon: "🍚",
    isActive: true,
  },
  {
    id: "demo-menu-4",
    name: "Nasi Tongkol Kemangi",
    category: "Menu Utama",
    price: 22000,
    hpp: 9800,
    taxPercent: 0,
    description: "Tongkol suwir aromatik daun kemangi & lalapan segar.",
    icon: "🐟",
    isActive: true,
  },
  {
    id: "demo-menu-5",
    name: "Tahu Walik Crispy (6 pcs)",
    category: "Cemilan & Snack",
    price: 15000,
    hpp: 5900,
    taxPercent: 0,
    description: "Tahu walik renyah isi adonan ayam gurih.",
    icon: "🥟",
    isActive: true,
  },
  {
    id: "demo-menu-6",
    name: "Kopi Susu Gula Aren 250ml",
    category: "Menu Minuman",
    price: 18000,
    hpp: 6150,
    taxPercent: 0,
    description: "Espresso blend arabika-robusta, susu creamy & gula aren.",
    icon: "☕",
    isActive: true,
  },
  {
    id: "demo-menu-7",
    name: "Es Jeruk Peras Murni",
    category: "Menu Minuman",
    price: 12000,
    hpp: 3800,
    taxPercent: 0,
    description: "Perasan jeruk segar tanpa pemanis buatan.",
    icon: "🍊",
    isActive: true,
  },
  {
    id: "demo-menu-8",
    name: "Es Teh Manis Nusantara",
    category: "Menu Minuman",
    price: 7000,
    hpp: 1650,
    taxPercent: 0,
    description: "Teh melati wangi dingin menyegarkan.",
    icon: "🧊",
    isActive: true,
  },
];

export const DEMO_ADDONS: AddOn[] = [
  { id: "demo-ao-1", name: "Level Sambal 1 (Sedang)", price: 0, hpp: 300, category: "Semua", isActive: true },
  { id: "demo-ao-2", name: "Level Sambal 3 (Pedas)", price: 2000, hpp: 700, category: "Semua", isActive: true },
  { id: "demo-ao-3", name: "Extra Telur Mata Sapi", price: 5000, hpp: 2200, category: "Menu Utama", isActive: true },
  { id: "demo-ao-4", name: "Extra Nasi Putih", price: 5000, hpp: 1500, category: "Menu Utama", isActive: true },
];

export const DEMO_VOUCHERS: Voucher[] = [
  {
    id: "demo-v-1",
    code: "HEMAT10",
    title: "Diskon Simulasi 10%",
    description: "Potongan 10% maks. Rp 12.000 (min. belanja Rp 30.000).",
    discountType: "percent",
    discountValue: 10,
    maxDiscount: 12000,
    minSubtotal: 30000,
    validUntil: "31 Des 2027",
    isActive: true,
  },
  {
    id: "demo-v-2",
    code: "PROMO5K",
    title: "Potongan Langsung Rp 5.000",
    description: "Potongan langsung Rp 5.000 (min. belanja Rp 25.000).",
    discountType: "fixed",
    discountValue: 5000,
    maxDiscount: null,
    minSubtotal: 25000,
    validUntil: "31 Des 2027",
    isActive: true,
  },
];

export function buildDemoTransactions(): Transaction[] {
  const ago = (hours: number) =>
    new Date(Date.now() - hours * 3600 * 1000).toISOString();

  return [
    {
      id: "demo-trx-108",
      orderNumber: "DEMO-108",
      customerName: "Budi Santoso",
      orderType: "dine-in",
      tableNumber: "04",
      subtotal: 84000,
      discountType: null,
      discountValue: 0,
      discountAmount: 0,
      tax: 8400,
      total: 84000,
      hppTotal: 33200,
      netProfit: 50800,
      cashReceived: 84000,
      change: 0,
      orderStatus: "PENDING",
      orderNotes: "Pesanan simulasi dari Menu Digital",
      paymentStatus: "PAID",
      paymentMethod: "QRIS",
      createdAt: ago(0.4),
      items: [
        { id: "dti-1", menuItemId: "demo-menu-1", nameSnapshot: "Ayam Geprek Sambal Matah", priceSnapshot: 24000, hppSnapshot: 10450, qty: 2 },
        { id: "dti-2", menuItemId: "demo-menu-6", nameSnapshot: "Kopi Susu Gula Aren 250ml", priceSnapshot: 18000, hppSnapshot: 6150, qty: 2 },
      ],
    },
    {
      id: "demo-trx-107",
      orderNumber: "#107",
      customerName: "Sari Kusuma",
      orderType: "dine-in",
      tableNumber: "02",
      subtotal: 132000,
      discountType: "percent",
      discountValue: 10,
      discountAmount: 12000,
      tax: 12000,
      total: 120000,
      hppTotal: 57000,
      netProfit: 63000,
      cashReceived: 150000,
      change: 30000,
      orderStatus: "ORDER_FINISH",
      orderNotes: "KASIR_CONFIRMED",
      paymentStatus: "PAID",
      paymentMethod: "QRIS",
      createdAt: ago(2.1),
      items: [
        { id: "dti-3", menuItemId: "demo-menu-3", nameSnapshot: "Rice Bowl Beef Teriyaki", priceSnapshot: 32000, hppSnapshot: 15200, qty: 3 },
        { id: "dti-4", menuItemId: "demo-menu-7", nameSnapshot: "Es Jeruk Peras Murni", priceSnapshot: 12000, hppSnapshot: 3800, qty: 3 },
      ],
    },
    {
      id: "demo-trx-106",
      orderNumber: "#106",
      customerName: "Andi Pratama",
      orderType: "takeaway",
      tableNumber: "-",
      subtotal: 138000,
      discountType: "fixed",
      discountValue: 5000,
      discountAmount: 5000,
      tax: 13300,
      total: 133000,
      hppTotal: 59200,
      netProfit: 73800,
      cashReceived: 150000,
      change: 17000,
      orderStatus: "ORDER_FINISH",
      orderNotes: "KASIR_CONFIRMED",
      paymentStatus: "PAID",
      paymentMethod: "CASH",
      createdAt: ago(4.5),
      items: [
        { id: "dti-5", menuItemId: "demo-menu-2", nameSnapshot: "Paket Hemat Geprek + Es Teh", priceSnapshot: 27000, hppSnapshot: 11850, qty: 4 },
        { id: "dti-6", menuItemId: "demo-menu-5", nameSnapshot: "Tahu Walik Crispy (6 pcs)", priceSnapshot: 15000, hppSnapshot: 5900, qty: 2 },
      ],
    },
    {
      id: "demo-trx-105",
      orderNumber: "#105",
      customerName: "Dina Rahma",
      orderType: "takeaway",
      tableNumber: "-",
      subtotal: 102000,
      discountType: null,
      discountValue: 0,
      discountAmount: 0,
      tax: 10200,
      total: 102000,
      hppTotal: 41700,
      netProfit: 60300,
      cashReceived: 102000,
      change: 0,
      orderStatus: "ORDER_FINISH",
      orderNotes: "KASIR_CONFIRMED",
      paymentStatus: "PAID",
      paymentMethod: "QRIS",
      createdAt: ago(26),
      items: [
        { id: "dti-7", menuItemId: "demo-menu-4", nameSnapshot: "Nasi Tongkol Kemangi", priceSnapshot: 22000, hppSnapshot: 9800, qty: 3 },
        { id: "dti-8", menuItemId: "demo-menu-6", nameSnapshot: "Kopi Susu Gula Aren 250ml", priceSnapshot: 18000, hppSnapshot: 6150, qty: 2 },
      ],
    },
    {
      id: "demo-trx-104",
      orderNumber: "#104",
      customerName: "Rizky Wijaya",
      orderType: "dine-in",
      tableNumber: "01",
      subtotal: 155000,
      discountType: "percent",
      discountValue: 10,
      discountAmount: 12000,
      tax: 14300,
      total: 143000,
      hppTotal: 60500,
      netProfit: 82500,
      cashReceived: 150000,
      change: 7000,
      orderStatus: "ORDER_FINISH",
      orderNotes: "KASIR_CONFIRMED",
      paymentStatus: "PAID",
      paymentMethod: "CASH",
      createdAt: ago(50),
      items: [
        { id: "dti-9", menuItemId: "demo-menu-1", nameSnapshot: "Ayam Geprek Sambal Matah", priceSnapshot: 24000, hppSnapshot: 10450, qty: 5 },
        { id: "dti-10", menuItemId: "demo-menu-8", nameSnapshot: "Es Teh Manis Nusantara", priceSnapshot: 7000, hppSnapshot: 1650, qty: 5 },
      ],
    },
  ];
}

export function seedDemoStorageIfNeeded(): void {
  if (typeof window === "undefined") return;
  try {
    if (!localStorage.getItem(DEMO_STORAGE_KEYS.menu)) {
      localStorage.setItem(DEMO_STORAGE_KEYS.menu, JSON.stringify(DEMO_MENU_ITEMS));
    }
    if (!localStorage.getItem(DEMO_STORAGE_KEYS.addons)) {
      localStorage.setItem(DEMO_STORAGE_KEYS.addons, JSON.stringify(DEMO_ADDONS));
    }
    if (!localStorage.getItem(DEMO_STORAGE_KEYS.categories)) {
      localStorage.setItem(DEMO_STORAGE_KEYS.categories, JSON.stringify(DEMO_CATEGORIES));
    }
    if (!localStorage.getItem(DEMO_STORAGE_KEYS.transactions)) {
      localStorage.setItem(
        DEMO_STORAGE_KEYS.transactions,
        JSON.stringify(buildDemoTransactions())
      );
    }
    if (!localStorage.getItem(DEMO_STORAGE_KEYS.vouchers)) {
      localStorage.setItem(DEMO_STORAGE_KEYS.vouchers, JSON.stringify(DEMO_VOUCHERS));
    }
    if (!localStorage.getItem(DEMO_STORAGE_KEYS.settings)) {
      localStorage.setItem(DEMO_STORAGE_KEYS.settings, JSON.stringify(DEMO_STORE_SETTINGS));
    }
  } catch {
    // ignore storage errors
  }
}

export function resetDemoStorage(): void {
  if (typeof window === "undefined") return;
  try {
    Object.values(DEMO_STORAGE_KEYS).forEach((key) => localStorage.removeItem(key));
    seedDemoStorageIfNeeded();
  } catch {
    // ignore storage errors
  }
}

export function getDemoVouchers(): Voucher[] {
  if (typeof window === "undefined") return DEMO_VOUCHERS;
  seedDemoStorageIfNeeded();
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEYS.vouchers);
    return raw ? (JSON.parse(raw) as Voucher[]) : DEMO_VOUCHERS;
  } catch {
    return DEMO_VOUCHERS;
  }
}

export function saveDemoVouchers(vouchers: Voucher[]): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(DEMO_STORAGE_KEYS.vouchers, JSON.stringify(vouchers));
  } catch {
    // ignore
  }
}
