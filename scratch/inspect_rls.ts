import { Client } from "pg";
import dotenv from "dotenv";
dotenv.config();

process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";

async function check() {
  const client = new Client({
    connectionString: process.env.DATABASE_URL?.replace(/[\?&]sslmode=[^&]+/g, ""),
    ssl: { rejectUnauthorized: false },
  });
  await client.connect();

  const rls = await client.query("SELECT tablename, rowsecurity FROM pg_tables WHERE schemaname = 'public';");
  console.log("RLS Status:\n", rls.rows);

  const policies = await client.query("SELECT schemaname, tablename, policyname, permissive, roles, cmd, qual FROM pg_policies WHERE schemaname = 'public';");
  console.log("Policies:\n", policies.rows);

  const rep = await client.query("SELECT relname, relreplident FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relkind = 'r';");
  console.log("Replica Identity (d=default, f=full):\n", rep.rows);

  await client.end();
}

check().catch(console.error);
