import "dotenv/config";
import { db } from "./db/index.js";
import { urls } from "./db/schema.js";

const configuredTotal = parseInt(process.env.SEED_TOTAL ?? "10000", 10);
const configuredBatch = parseInt(process.env.SEED_BATCH ?? "1000", 10);

const TOTAL = Number.isInteger(configuredTotal) && configuredTotal > 0 ? configuredTotal : 10_000;
const BATCH = Number.isInteger(configuredBatch) && configuredBatch > 0 ? configuredBatch : 1_000;
const BASE_URL = "http://example.com";

const batches = Math.ceil(TOTAL / BATCH);

for (let b = 0; b < batches; b++) {
  const start = b * BATCH;
  const size = Math.min(BATCH, TOTAL - start);
  const values = Array.from({ length: size }, (_, i) => ({
    longUrl: `${BASE_URL}/${start + i}`,
  }));

  await db.insert(urls).values(values);

  if ((b + 1) % 10 === 0 || b === batches - 1) {
    console.log(
      `Seeded ${Math.min((b + 1) * BATCH, TOTAL)} / ${TOTAL} records`,
    );
  }
}

console.log("Done!");
process.exit(0);
