import "dotenv/config";
import { db } from "./db/index.js";
import { urls } from "./db/schema.js";

await db.update(urls).set({ longUrl: "http://google.com" });

console.log("Updated all URLs to http://google.com");
process.exit(0);
