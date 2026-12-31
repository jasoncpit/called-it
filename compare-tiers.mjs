// Only run manually. Twelve API requests, using the same decision route and timeout as the editor.
import { classify } from "./lib/decision.js";
const cache = new Map();
const POST = (req) =>
  classify(req, {
    ip: "test",
    call: async (op, a = {}) => {
      if (op === "cache") cache.set(a.id, a.rating);
      return { cached: cache.get(a.id) };
    },
  });
if (!process.env.OPENROUTER_API_KEY)
  throw Error("Set OPENROUTER_API_KEY for the live comparison");
// Keep failed primary calls from being scored as successful fallback calls.
process.env.TIER_FALLBACK_MODEL = "";
const samples = [
  ["Safe", "Apple refreshes its iPhone lineup"],
  ["Safe", "At least one tropical storm forms in the Atlantic"],
  ["Bold", "London Heathrow records a 38°C day"],
  ["Bold", "A streaming original wins the Best Picture Oscar"],
  ["Wild", "A crewed spacecraft touches down on Jupiter"],
  ["Wild", "The UK switches its currency to Bitcoin"],
];
const results = [];
for (const [i, [expected, text]] of samples.entries()) {
  const models = ["google/gemini-2.5-flash-lite", "openai/gpt-6-luna"];
  for (const model of i % 2 ? models.reverse() : models) {
    process.env.TIER_MODEL = model;
    const start = performance.now();
    const r = await POST(
      new Request("http://localhost/api/tier", {
        method: "POST",
        body: JSON.stringify({ text }),
      }),
    );
    const tier = r.status === 200 ? (await r.json()).tier : "unavailable";
    results.push({
      model,
      text,
      expected,
      tier,
      ms: Math.round(performance.now() - start),
      match: tier === expected,
    });
  }
}
console.table(results);
for (const model of new Set(results.map((x) => x.model))) {
  let rows = results
    .filter((x) => x.model === model)
    .sort((a, b) => a.ms - b.ms);
  console.log(model, {
    medianMs: (rows[2].ms + rows[3].ms) / 2,
    agreement: rows.filter((r) => r.match).length + "/6",
    failed: rows.filter((r) => r.tier === "unavailable").length,
  });
}
