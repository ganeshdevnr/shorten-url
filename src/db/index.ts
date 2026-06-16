import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { urls } from "./schema.js";


const client = postgres(process.env.DATABASE_URL!, { max: 1000 });
export const db = drizzle(client, { schema: { urls } });
