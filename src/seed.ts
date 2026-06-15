import "dotenv/config";
import { db } from "./db/index.js";
import { urls } from "./db/schema.js";

const TOTAL = 1_000_000;
const BATCH = 10_000;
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
