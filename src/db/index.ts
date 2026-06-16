import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { urls } from "./schema";

function parsePositiveInt(value: string | undefined, fallback: number): number {
  const parsed = parseInt(value ?? "", 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

export const pgClusterWorkerCount = parsePositiveInt(process.env.CLUSTER_WORKER_COUNT, 1);
export const pgTotalPoolBudget = parsePositiveInt(process.env.PG_POOL_SIZE, 10);
const configuredPerWorkerPoolSize = parseInt(process.env.PG_POOL_SIZE_PER_WORKER ?? "", 10);
export const pgPoolSize =
  Number.isInteger(configuredPerWorkerPoolSize) && configuredPerWorkerPoolSize > 0
    ? configuredPerWorkerPoolSize
    : Math.max(1, Math.floor(pgTotalPoolBudget / pgClusterWorkerCount));
export const pgEffectiveTotalPoolSize = pgPoolSize * pgClusterWorkerCount;
export const pgConnectionReuseMode = "pooled shared client; connections are reused, not created per request";

export const sql = postgres(process.env.DATABASE_URL!, { max: pgPoolSize });
export const db = drizzle(sql, { schema: { urls } });
