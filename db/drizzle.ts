import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

import * as schema from "./schema";

const rawUrl = process.env.DATABASE_URL ?? "";
const connectionString = rawUrl.replace(/([?&])sslmode=[^&]*(&|$)/, (_, sep, end) =>
  end ? sep : ""
);

const pool = new Pool({
  connectionString,
  ssl: rawUrl.includes("supabase.") ? { rejectUnauthorized: false } : undefined,
});
const db = drizzle(pool, { schema });

export default db;
