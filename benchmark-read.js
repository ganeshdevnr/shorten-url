import autocannon from "autocannon";

const BASE_URL = process.env.BASE_URL ?? "http://localhost:3000";
const DEFAULT_CONCURRENCY = "10";
const DEFAULT_DURATION = 30;
const DEFAULT_COUNT = 10_000;
const DEFAULT_ID = 1;
const DEFAULT_MODE = "random";
const ALPHABET = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";

function getArgValue(name, defaultValue) {
  const index = process.argv.indexOf(`--${name}`);
  if (index === -1) return defaultValue;
  return process.argv[index + 1] ?? defaultValue;
}

function parseConcurrency(value) {
  const levels = value
    .split(",")
    .map((part) => parseInt(part.trim(), 10))
    .filter((level) => Number.isInteger(level) && level > 0);

  if (levels.length === 0) {
    throw new Error("--concurrency must include at least one positive integer");
  }

  return levels;
}

function parsePositiveInteger(value, name) {
  const parsed = parseInt(value, 10);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`--${name} must be a positive integer`);
  }

  return parsed;
}

function parseMode(value) {
  if (value !== "random" && value !== "same") {
    throw new Error("--mode must be either random or same");
  }

  return value;
}

function encodeId(id) {
  if (id === 0) return "0";
  let result = "";
  while (id > 0) {
    result += ALPHABET[id % 62];
    id = Math.floor(id / 62);
  }
  return result.split("").reverse().join("");
}

function randomId(count) {
  return Math.floor(Math.random() * count) + 1;
}

function statusCodeSummary(result) {
  if (!result.statusCodeStats) return "not available";

  return Object.entries(result.statusCodeStats)
    .sort(([a], [b]) => Number(a) - Number(b))
    .map(([status, count]) => `${status}: ${count}`)
    .join(", ");
}

function runBenchmark({ concurrency, count, duration, mode, sameId }) {
  return new Promise((resolve, reject) => {
    const samePath = `/${encodeId(sameId)}`;
    const instance = autocannon({
      url: BASE_URL,
      connections: concurrency,
      duration,
      method: "GET",
      requests:
        mode === "same"
          ? [{ path: samePath, method: "GET" }]
          : [
              {
                method: "GET",
                setupRequest: (request) => ({
                  ...request,
                  path: `/${encodeId(randomId(count))}`,
                }),
              },
            ],
    });

    instance.on("start", () => {
      console.log("Benchmark: GET /:shortUrl");
      console.log(`Mode: ${mode}`);
      if (mode === "random") console.log(`Random ID range: 1-${count}`);
      if (mode === "same") console.log(`Repeated ID: ${sameId}, path: ${samePath}`);
      console.log(`Concurrency: ${concurrency}, Duration: ${duration}s`);
      console.log("Redirects are expected responses for successful GETs.");
      console.log("");
    });

    instance.on("done", (result) => {
      const total = result.requests.total;
      const runDuration = result.duration;
      const reqSec = result.requests.average;
      const p50 = result.latency.p50;
      const p99 = result.latency.p99;
      const errors = result.errors;
      const timeouts = result.timeouts;
      const non2xx = result.non2xx;
      const errorCount = errors + timeouts;

      console.log("--- Results ---");
      console.log(`Requests:       ${total}`);
      console.log(`Duration:       ${(runDuration / 1000).toFixed(1)}s`);
      console.log(`Requests/sec:   ${reqSec.toFixed(1)}`);
      console.log(`Latency p50:    ${p50.toFixed(1)} ms`);
      console.log(`Latency p99:    ${p99.toFixed(1)} ms`);
      console.log(`Errors:         ${errorCount}`);
      console.log(`  timeouts:     ${timeouts}`);
      console.log(`  connection:   ${errors}`);
      console.log(`Non-2xx:        ${non2xx} (301 redirects are expected)`);
      console.log(`Status codes:   ${statusCodeSummary(result)}`);
      console.log("");
      resolve();
    });

    instance.on("error", reject);
  });
}

const concurrencyLevels = parseConcurrency(getArgValue("concurrency", DEFAULT_CONCURRENCY));
const duration = parsePositiveInteger(getArgValue("duration", String(DEFAULT_DURATION)), "duration");
const count = parsePositiveInteger(getArgValue("count", String(DEFAULT_COUNT)), "count");
const sameId = parsePositiveInteger(getArgValue("id", String(DEFAULT_ID)), "id");
const mode = parseMode(getArgValue("mode", DEFAULT_MODE));

console.log(`Concurrency ladder: ${concurrencyLevels.join(", ")}`);
console.log("");

for (const concurrency of concurrencyLevels) {
  await runBenchmark({ concurrency, count, duration, mode, sameId });
}
