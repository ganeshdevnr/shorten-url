import express from "express";

const app = express();
const port = process.env.PORT ?? 3000;

app.use(express.json());

const urlMap = new Map<string, string>();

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

app.post("/encode", (req, res) => {
  const { id } = req.body;

  if (typeof id !== "number" || !Number.isInteger(id) || id < 0) {
    res.status(400).json({ error: "id must be a non-negative integer" });
    return;
  }

  res.json({ encoded: encodeId(id) });
});

app.post("/shorten", (req, res) => {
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

  const id = urlMap.size;
  const shortCode = encodeId(id);
  const shortUrl = `${req.protocol}://${req.get("host")}/${shortCode}`;

  urlMap.set(shortCode, url);

  res.status(201).json({ shortUrl, originalUrl: url });
});

app.get("/:shortUrl", (req, res) => {
  const { shortUrl } = req.params;
  const original = urlMap.get(shortUrl);

  if (!original) {
    res.status(404).json({ error: "short URL not found" });
    return;
  }

  res.redirect(301, original);
});

app.listen(port, () => {
  console.log(`Server running at http://localhost:${port}`);
});
