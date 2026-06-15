const BASE_URL = "http://localhost:3000";
const TOTAL = 1000;
const results = [];
let success = 0;
let failed = 0;

async function sendRequest(i) {
  const start = performance.now();
  try {
    const res = await fetch(`${BASE_URL}/shorten`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        url: `http://example.com/bench-${i}-${Date.now()}`,
      }),
    });
    if (res.ok) success++;
    else failed++;
  } catch {
    failed++;
  }
  results.push(performance.now() - start);
}

const overallStart = performance.now();
await Promise.all(Array.from({ length: TOTAL }, (_, i) => sendRequest(i)));
const totalTime = performance.now() - overallStart;
const avg = results.reduce((a, b) => a + b, 0) / results.length;

console.log(`Requests:     ${TOTAL}`);
console.log(`Total time:   ${totalTime.toFixed(2)}ms`);
console.log(`Average:      ${avg.toFixed(2)}ms`);
console.log(`Successful:   ${success}`);
console.log(`Failed:       ${failed}`);
