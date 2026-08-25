import { createClient } from "@supabase/supabase-js";
import dotenv from "dotenv";
dotenv.config();

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || "";

if (!supabaseUrl || !supabaseKey) {
  console.error("Supabase credentials missing in env");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function syncAddOnsDB() {
  console.log("Fetching all AddOn records from Supabase DB...");
  const { data: addOns, error } = await supabase.from("AddOn").select("*");

  if (error) {
    console.error("Error fetching AddOns:", error);
    return;
  }

  console.log(`Found ${addOns.length} AddOns in Supabase DB.`);

  for (const addon of addOns) {
    const nameLower = (addon.name || "").toLowerCase();
    let targetCat = addon.category;

    if (nameLower.includes("nasi") || nameLower.includes("karbo")) {
      targetCat = "🍚 Pilihan Nasi";
    } else if (
      nameLower.includes("sambal") ||
      nameLower.includes("bawang") ||
      nameLower.includes("hijau") ||
      nameLower.includes("matah") ||
      nameLower.includes("terasi")
    ) {
      targetCat = "🌶️ Pilihan Sambal";
    } else if (
      nameLower.includes("pedas") ||
      nameLower.includes("level") ||
      nameLower.includes("sedang") ||
      nameLower.includes("super")
    ) {
      targetCat = "🔥 Level Pedas";
    } else if (
      (nameLower.includes("es") && nameLower.includes("teh")) ||
      (nameLower.includes("es") && nameLower.includes("jeruk")) ||
      nameLower.includes("mineral")
    ) {
      targetCat = "🍹 Pilihan Minuman Paket";
    } else if (nameLower.includes("gula") || nameLower.includes("manis")) {
      targetCat = "🍬 Level Manis";
    } else if (nameLower.includes("ice") || nameLower.includes("suhu") || nameLower.includes("hangat")) {
      targetCat = "🧊 Level Es";
    } else if (
      nameLower.includes("tahu") ||
      nameLower.includes("tempe") ||
      nameLower.includes("terong") ||
      nameLower.includes("telur")
    ) {
      targetCat = "🍳 Ekstra Topping / Lauk";
    }

    if (targetCat !== addon.category) {
      console.log(`Updating AddOn "${addon.name}": "${addon.category}" -> "${targetCat}"`);
      await supabase.from("AddOn").update({ category: targetCat }).eq("id", addon.id);
    }
  }

  console.log("✅ Supabase AddOn DB Categories 100% Synchronized!");
}

syncAddOnsDB();
