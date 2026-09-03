import { Client } from "pg";
import dotenv from "dotenv";
dotenv.config();

process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";

async function applyOptimizations() {
  console.log("=== APPLYING SUPABASE DATABASE OPTIMIZATIONS ===");
  const rawUrl = process.env.DATABASE_URL || "";
  const cleanUrl = rawUrl.replace(/[\?&]sslmode=[^&]+/g, "");

  const client = new Client({
    connectionString: cleanUrl,
    ssl: { rejectUnauthorized: false },
  });

  await client.connect();
  console.log(" Connected to Supabase PostgreSQL!");

  // 1. Set all MenuItems taxPercent = 0
  console.log("\n1. Resetting taxPercent to 0 on all MenuItems...");
  const taxUpdate = await client.query(`UPDATE "MenuItem" SET "taxPercent" = 0;`);
  console.log(` Updated ${taxUpdate.rowCount} rows in MenuItem to taxPercent = 0`);

  // 2. Set REPLICA IDENTITY FULL for clean real-time broadcasts
  console.log("\n2. Setting REPLICA IDENTITY FULL on all POS & Menu tables...");
  const tables = [
    "MenuItem",
    "AddOn",
    "StoreSettings",
    "Transaction",
    "TransactionItem",
    "Voucher",
  ];

  for (const table of tables) {
    try {
      await client.query(`ALTER TABLE "${table}" REPLICA IDENTITY FULL;`);
      console.log(` Set REPLICA IDENTITY FULL on "${table}"`);
    } catch (e: any) {
      console.warn(` Warning setting REPLICA IDENTITY on "${table}":`, e.message);
    }
  }

  // 3. Ensure all tables are in supabase_realtime publication
  console.log("\n3. Ensuring tables are in supabase_realtime publication...");
  for (const table of tables) {
    try {
      await client.query(`ALTER PUBLICATION supabase_realtime ADD TABLE "${table}";`);
      console.log(` Added "${table}" to supabase_realtime publication`);
    } catch (e: any) {
      if (e.message.includes("already member")) {
        console.log(` "${table}" is already member of supabase_realtime`);
      } else {
        console.warn(` Note for "${table}":`, e.message);
      }
    }
  }

  // 4. Verify Replica Identity
  const rep = await client.query(
    `SELECT relname, relreplident FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relkind = 'r' AND relname = ANY($1);`,
    [tables]
  );
  console.log("\nVerification of Replica Identity (f = FULL):", rep.rows);

  await client.end();
  console.log("\n Database optimizations completed successfully!");
}

applyOptimizations().catch(console.error);
