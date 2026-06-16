import autocannon from "autocannon";

const BASE_URL = process.env.BASE_URL ?? "http://localhost:3000";
const DEFAULT_CONCURRENCY = "10";
const DEFAULT_DURATION = 30;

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

function parseDuration(value) {
  const duration = parseInt(value, 10);
  if (!Number.isInteger(duration) || duration <= 0) {
    throw new Error("--duration must be a positive integer");
  }

  return duration;
}

function runBenchmark(concurrency, duration) {
  return new Promise((resolve, reject) => {
    const instance = autocannon({
      url: `${BASE_URL}/shorten`,
      connections: concurrency,
      duration,
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: "http://example.com/bench" }),
    });

    instance.on("start", () => {
      console.log(`Benchmark: POST /shorten`);
      console.log(`Concurrency: ${concurrency}, Duration: ${duration}s`);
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
      const errorCount = errors + timeouts + non2xx;

      console.log("--- Results ---");
      console.log(`Requests:       ${total}`);
      console.log(`Duration:       ${(runDuration / 1000).toFixed(1)}s`);
      console.log(`Requests/sec:   ${reqSec.toFixed(1)}`);
      console.log(`Latency p50:    ${p50.toFixed(1)} ms`);
      console.log(`Latency p99:    ${p99.toFixed(1)} ms`);
      console.log(`Errors:         ${errorCount}`);
      console.log(`  timeouts:     ${timeouts}`);
      console.log(`  non-2xx:      ${non2xx}`);
      console.log(`  connection:   ${errors}`);
      console.log("");
      resolve();
    });

    instance.on("error", reject);
  });
}

const concurrencyLevels = parseConcurrency(getArgValue("concurrency", DEFAULT_CONCURRENCY));
const duration = parseDuration(getArgValue("duration", String(DEFAULT_DURATION)));

console.log(`Concurrency ladder: ${concurrencyLevels.join(", ")}`);
console.log("");

for (const concurrency of concurrencyLevels) {
  await runBenchmark(concurrency, duration);
}
