import "dotenv/config";
import postgres from "postgres";

const sql = postgres(process.env.DATABASE_URL!);
await sql.unsafe("DROP SCHEMA IF EXISTS public CASCADE");
await sql.unsafe("CREATE SCHEMA public");
await sql.end();
