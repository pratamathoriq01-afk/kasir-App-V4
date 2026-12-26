import React from "react";
import {
  Package,
  Drumstick,
  Fish,
  CupSoda,
  UtensilsCrossed,
  Cookie,
  CakeSlice,
  Flame,
  Coffee,
  Soup,
  Snowflake,
  Sparkles,
  Layers,
  type LucideIcon,
} from "lucide-react";

export function getCategoryIcon(categoryName?: string | null): LucideIcon {
  const cat = (categoryName || "").toLowerCase().trim();
  if (cat === "semua" || cat === "all") return Layers;
  if (cat.includes("paket") || cat.includes("bundling") || cat.includes("komplit")) return Package;
  if (cat.includes("ayam") || cat.includes("bebek")) return Drumstick;
  if (cat.includes("ikan") || cat.includes("seafood") || cat.includes("lele") || cat.includes("tongkol")) return Fish;
  if (cat.includes("kopi") || cat.includes("coffee")) return Coffee;
  if (cat.includes("minuman") || cat.includes("drink") || cat.includes("beverage") || cat.includes("es ")) return CupSoda;
  if (cat.includes("dessert") || cat.includes("kue") || cat.includes("manis")) return CakeSlice;
  if (cat.includes("cemilan") || cat.includes("snack") || cat.includes("gorengan")) return Cookie;
  if (cat.includes("sambal") || cat.includes("pedas")) return Flame;
  if (cat.includes("nasi") || cat.includes("karbo") || cat.includes("kuah") || cat.includes("soto")) return Soup;
  if (cat.includes("es") || cat.includes("ice") || cat.includes("suhu")) return Snowflake;
  if (cat.includes("topping") || cat.includes("ekstra")) return Sparkles;
  return UtensilsCrossed;
}

interface CategoryIconProps {
  category?: string | null;
  className?: string;
  strokeWidth?: number;
}

/** Static React component wrapper — avoids React 19 static-components render lint error */
export function CategoryIcon({
  category,
  className = "w-4 h-4",
  strokeWidth = 1.85,
}: CategoryIconProps) {
  const cat = (category || "").toLowerCase().trim();
  if (cat === "semua" || cat === "all")
    return <Layers className={className} strokeWidth={strokeWidth} />;
  if (cat.includes("paket") || cat.includes("bundling") || cat.includes("komplit"))
    return <Package className={className} strokeWidth={strokeWidth} />;
  if (cat.includes("ayam") || cat.includes("bebek"))
    return <Drumstick className={className} strokeWidth={strokeWidth} />;
  if (cat.includes("ikan") || cat.includes("seafood") || cat.includes("lele") || cat.includes("tongkol"))
    return <Fish className={className} strokeWidth={strokeWidth} />;
  if (cat.includes("kopi") || cat.includes("coffee"))
    return <Coffee className={className} strokeWidth={strokeWidth} />;
  if (cat.includes("minuman") || cat.includes("drink") || cat.includes("beverage") || cat.includes("es "))
    return <CupSoda className={className} strokeWidth={strokeWidth} />;
  if (cat.includes("dessert") || cat.includes("kue") || cat.includes("manis"))
    return <CakeSlice className={className} strokeWidth={strokeWidth} />;
  if (cat.includes("cemilan") || cat.includes("snack") || cat.includes("gorengan"))
    return <Cookie className={className} strokeWidth={strokeWidth} />;
  if (cat.includes("sambal") || cat.includes("pedas"))
    return <Flame className={className} strokeWidth={strokeWidth} />;
  if (cat.includes("nasi") || cat.includes("karbo") || cat.includes("kuah") || cat.includes("soto"))
    return <Soup className={className} strokeWidth={strokeWidth} />;
  if (cat.includes("es") || cat.includes("ice") || cat.includes("suhu"))
    return <Snowflake className={className} strokeWidth={strokeWidth} />;
  if (cat.includes("topping") || cat.includes("ekstra"))
    return <Sparkles className={className} strokeWidth={strokeWidth} />;
  return <UtensilsCrossed className={className} strokeWidth={strokeWidth} />;
}
