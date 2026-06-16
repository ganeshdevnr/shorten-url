import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { urls } from "./schema";

const configuredPoolSize = parseInt(process.env.PG_POOL_SIZE ?? "10", 10);
export const pgPoolSize = Number.isInteger(configuredPoolSize) && configuredPoolSize > 0 ? configuredPoolSize : 10;
export const pgConnectionReuseMode = "pooled shared client; connections are reused, not created per request";

export const sql = postgres(process.env.DATABASE_URL!, { max: pgPoolSize });
export const db = drizzle(sql, { schema: { urls } });
