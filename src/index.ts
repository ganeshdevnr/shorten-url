import "dotenv/config";
import express from "express";
import { eq } from "drizzle-orm";
import { db } from "./db/index.js";
import { urls } from "./db/schema.js";

const app = express();
const port = process.env.PORT ?? 3000;

app.use(express.json());

const ALPHABET = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";

function encodeId(id: number): string {
  if (id === 0) return "0";
  let result = "";
  while (id > 0) {
    result += ALPHABET[id % 62];
    id = Math.floor(id / 62);
  }
  return result.split("").reverse().join("");
}

function decodeShortUrl(shortUrl: string): number {
  let id = 0;
  for (const char of shortUrl) {
    id = id * 62 + ALPHABET.indexOf(char);
  }
  return id;
}

app.post("/encode", (req, res) => {
  const { id } = req.body;

  if (typeof id !== "number" || !Number.isInteger(id) || id < 0) {
    res.status(400).json({ error: "id must be a non-negative integer" });
    return;
  }

  res.json({ encoded: encodeId(id) });
});

app.post("/shorten", async (req, res) => {
  const { url } = req.body;

  if (!url || typeof url !== "string") {
    res.status(400).json({ error: "url is required and must be a string" });
    return;
  }

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    res.status(400).json({ error: "url must be a valid URL" });
    return;
  }

  if (!["http:", "https:"].includes(parsed.protocol)) {
    res.status(400).json({ error: "url must use http or https protocol" });
    return;
  }

  const [{ id }] = await db
    .insert(urls)
    .values({ longUrl: url })
    .returning({ id: urls.id });

  const shortCode = encodeId(id);
  const shortUrl = `${req.protocol}://${req.get("host")}/${shortCode}`;

  res.status(201).json({ shortUrl, originalUrl: url });
});

app.get("/:shortUrl", async (req, res) => {
  const { shortUrl } = req.params;
  const id = decodeShortUrl(shortUrl);

  const [row] = await db.select().from(urls).where(eq(urls.id, id));

  if (!row) {
    res.status(404).json({ error: "short URL not found" });
    return;
  }

  res.redirect(301, row.longUrl);
});

app.listen(port, () => {
  console.log(`Server running at http://localhost:${port}`);
});
