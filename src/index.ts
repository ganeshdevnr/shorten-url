import "dotenv/config";
import { metrics, trace } from "@opentelemetry/api";
import express from "express";
import { pgConnectionReuseMode, pgPoolSize, sql } from "./db/index";

const app = express();
const tracer = trace.getTracer("url-shortener");
const meter = metrics.getMeter("url-shortener");
const httpRequestDurationMs = meter.createHistogram("http_request_duration_ms", {
  description: "Total HTTP request duration",
  unit: "ms",
});
const port = process.env.PORT ?? 8000;
const configuredShortenTimingSampleRate = parseInt(process.env.SHORTEN_TIMING_SAMPLE_RATE ?? "10", 10);
const shortenTimingSampleRate =
  Number.isInteger(configuredShortenTimingSampleRate) && configuredShortenTimingSampleRate > 0
    ? configuredShortenTimingSampleRate
    : 10;
const configuredReadTimingSampleRate = parseInt(process.env.READ_TIMING_SAMPLE_RATE ?? "10", 10);
const readTimingSampleRate =
  Number.isInteger(configuredReadTimingSampleRate) && configuredReadTimingSampleRate > 0
    ? configuredReadTimingSampleRate
    : 10;
let shortenRequestCount = 0;
let readRequestCount = 0;

app.use((req, res, next) => {
  const start = performance.now();

  res.on("finish", () => {
    httpRequestDurationMs.record(performance.now() - start, {
      method: req.method,
      status_code: res.statusCode,
    });
  });

  next();
});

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
  const handlerStart = performance.now();
  const requestNumber = ++shortenRequestCount;
  console.log("POST /shorten body:", JSON.stringify(req.body));
  const { url } = req.body;

  if (!url || typeof url !== "string") {
    console.log("  → 400: missing url");
    res.status(400).json({ error: "url is required and must be a string" });
    return;
  }

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    console.log("  → 400: invalid URL");
    res.status(400).json({ error: "url must be a valid URL" });
    return;
  }

  if (!["http:", "https:"].includes(parsed.protocol)) {
    console.log("  → 400: bad protocol");
    res.status(400).json({ error: "url must use http or https protocol" });
    return;
  }

  const acquireStart = performance.now();
  const reserved = await tracer.startActiveSpan("pool.acquire", async (span) => {
    try {
      return await sql.reserve();
    } finally {
      span.end();
    }
  });
  const acquireMs = performance.now() - acquireStart;

  let id: number;
  let insertMs = 0;
  try {
    const insertStart = performance.now();
    const [row] = await tracer.startActiveSpan("db.query", async (span) => {
      try {
        return await reserved<{ id: number }[]>`
          insert into urls (long_url)
          values (${url})
          returning id
        `;
      } finally {
        span.end();
      }
    });
    insertMs = performance.now() - insertStart;
    id = row.id;
  } finally {
    reserved.release();
  }

  const shortCode = encodeId(id);
  const shortUrl = `${req.protocol}://${req.get("host")}/${shortCode}`;

  const totalMs = performance.now() - handlerStart;
  if (requestNumber === 1 || requestNumber % shortenTimingSampleRate === 0) {
    console.log(
      `  timing #${requestNumber}: db acquire ${acquireMs.toFixed(2)} ms, insert ${insertMs.toFixed(2)} ms, total handler ${totalMs.toFixed(2)} ms`,
    );
  }

  console.log("  → 201: inserted id", id);
  res.status(201).json({ shortUrl, originalUrl: url });
});

app.get("/:shortUrl", async (req, res) => {
  const handlerStart = performance.now();
  const requestNumber = ++readRequestCount;
  const { shortUrl } = req.params;
  const id = decodeShortUrl(shortUrl);

  const acquireStart = performance.now();
  const reserved = await sql.reserve();
  const acquireMs = performance.now() - acquireStart;

  let row: { longUrl: string } | undefined;
  let queryMs = 0;
  try {
    const queryStart = performance.now();
    [row] = await reserved<{ longUrl: string }[]>`
      select long_url as "longUrl"
      from urls
      where id = ${id}
      limit 1
    `;
    queryMs = performance.now() - queryStart;
  } finally {
    reserved.release();
  }

  const totalMs = performance.now() - handlerStart;

  if (requestNumber === 1 || requestNumber % readTimingSampleRate === 0) {
    console.log(
      `  GET /${shortUrl} timing #${requestNumber}: pool acquire ${acquireMs.toFixed(2)} ms, query execute ${queryMs.toFixed(2)} ms, total handler ${totalMs.toFixed(2)} ms`,
    );
  }

  if (!row) {
    res.status(404).json({ error: "short URL not found" });
    return;
  }

  res.redirect(301, row.longUrl);
});

app.listen(port, () => {
  console.log(`Server running at http://localhost:${port}`);
  console.log(`Postgres pool size: ${pgPoolSize}`);
  console.log(`Postgres connection mode: ${pgConnectionReuseMode}`);
});
