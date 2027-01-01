import test from "node:test";
import assert from "node:assert/strict";
import { pool, key, score } from "./lib/game.js";
import { judge } from "./lib/judge.js";
import { items, admin, ask } from "./lib/server.js";
import { standings } from "./lib/standings.js";
const card = pool.slice(0, 24);
const hits = (indices) =>
  Object.fromEntries(
    indices.map((i) => [key(card[i].text), { status: "confirmed" }]),
  );
test("free centre and both diagonals", () =>
  assert.equal(score(card, hits([0, 6, 17, 23, 4, 8, 15, 19])).points, 180));
test("full house counts 12 lines", () =>
  assert.equal(score(card, hits([...card.keys()])).points, 840));
test("free alone earns nothing", () => assert.equal(score(card, {}).points, 0));
test("duplicate rejected", () =>
  assert.equal(items.safeParse([...card.slice(1), card[1]]).success, false));
test("missing sources held", () =>
  assert.equal(
    judge(
      { json: { status: "confirmed", reason: "maybe" }, sources: [] },
      "2027-03-01",
    ).status,
    "review",
  ));
test("no secret no access", () =>
  assert.equal(admin(new Request("http://localhost")), false));
test("monthly standings exclude future scores", () => {
  let a = standings(
    [{ name: "A", items: card }],
    [
      {
        period: "2027-05-01",
        prediction: key(card[0].text),
        status: "confirmed",
      },
    ],
    "2027-04-01",
  );
  assert.equal(a[0].points, 0);
  assert.equal(a[0].hits, 0);
});
import { estimate } from "./lib/tier.js";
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
test("local likelihood labels are independent of bingo points", () => {
  for (const [text, tier] of [
    ["It will rain in the UK", "Safe"],
    ["Liverpool win the league", "Bold"],
    ["Humans land on Mars", "Wild"],
  ])
    assert.equal(estimate(text).tier, tier);
});
test("tier endpoint validates the decision model response and returns no estimate on failure", async (t) => {
  const old = process.env.OPENROUTER_API_KEY;
  process.env.OPENROUTER_API_KEY = "fake";
  const req = (text) =>
    new Request("http://localhost/api/tier", {
      method: "POST",
      body: JSON.stringify({ text }),
    });
  try {
    let mock = t.mock.method(globalThis, "fetch", async () =>
      Response.json({
        choices: [
          {
            message: {
              content: JSON.stringify({
                tier: "Wild",
                reason: "A crewed landing requires major advances.",
              }),
            },
          },
        ],
      }),
    );
    let r = await POST(req("Crewed Mars landing"));
    assert.equal((await r.json()).tier, "Wild");
    await POST(req("Crewed Mars landing"));
    assert.equal(mock.mock.calls.length, 1);
    mock.mock.mockImplementation(async () =>
      Response.json({ choices: [{ message: { content: "{}" } }] }),
    );
    assert.equal((await POST(req("An unrelated forecast"))).status, 204);
  } finally {
    if (old === undefined) delete process.env.OPENROUTER_API_KEY;
    else process.env.OPENROUTER_API_KEY = old;
  }
});
test("Flash-Lite falls back to Luna once for errors, timeouts and invalid ratings", async (t) => {
  const names = ["OPENROUTER_API_KEY", "TIER_MODEL", "TIER_FALLBACK_MODEL"];
  const saved = names.map((k) => process.env[k]);
  t.after(() =>
    names.forEach((k, i) => {
      if (saved[i] === undefined) delete process.env[k];
      else process.env[k] = saved[i];
    }),
  );
  process.env.OPENROUTER_API_KEY = "mock";
  delete process.env.TIER_MODEL;
  delete process.env.TIER_FALLBACK_MODEL;
  const models = [];
  const response = (tier) =>
    Response.json({
      choices: [
        {
          message: {
            content: JSON.stringify({ tier, reason: "A plausible result." }),
          },
        },
      ],
    });
  const request = (text) =>
    POST(
      new Request("http://localhost/api/tier", {
        method: "POST",
        body: JSON.stringify({ text }),
      }),
    );
  let failure;
  t.mock.method(globalThis, "fetch", async (_, opts) => {
    const { model, reasoning } = JSON.parse(opts.body);
    models.push([model, reasoning?.effort]);
    if (model === "openai/gpt-6-luna") return response("Bold");
    if (failure === "timeout")
      throw new DOMException("Timeout", "TimeoutError");
    return failure === "invalid"
      ? response("Unknown")
      : new Response(null, { status: 503 });
  });
  for (failure of ["timeout", "invalid", "unavailable"]) {
    const text = "Fallback test " + failure;
    assert.equal((await (await request(text)).json()).tier, "Bold");
    await request(text);
    assert.deepEqual(models.splice(0), [
      ["google/gemini-2.5-flash-lite", undefined],
      ["openai/gpt-6-luna", "none"],
    ]);
  }
  process.env.TIER_MODEL = "openai/gpt-6-luna";
  await request("single Luna call");
  assert.equal(models.length, 1);
});
test("monthly search requests web results and needs citations for a decisive verdict", async (t) => {
  const old = process.env.OPENROUTER_API_KEY;
  process.env.OPENROUTER_API_KEY = "mock";
  t.after(() => {
    if (old === undefined) delete process.env.OPENROUTER_API_KEY;
    else process.env.OPENROUTER_API_KEY = old;
  });
  const url = "https://example.org/report";
  const period = "2027-02-01";
  let annotations = [{ url_citation: { url } }];
  t.mock.method(globalThis, "fetch", async (_, opts) => {
    const body = JSON.parse(opts.body);
    assert.equal(body.model, "test/referee");
    assert.deepEqual(body.plugins, [{ id: "web", max_results: 5 }]);
    return Response.json({
      choices: [
        {
          message: {
            content: JSON.stringify({
              status: "confirmed",
              reason: "A dated report confirms this.",
            }),
            annotations,
          },
        },
      ],
    });
  });
  const check = async () =>
    judge(
      await ask(
        "test/referee",
        "Test",
        { prediction: "Test event", cutoff: period },
        true,
      ),
      period,
    );
  const cited = await check();
  assert.equal(cited.status, "confirmed");
  assert.deepEqual(cited.sources, [url]);
  annotations = [];
  assert.equal((await check()).status, "review");
});
import { markets } from "./lib/game.js";
test("market prompts fit the board and have sources", () => {
  assert.equal(new Set(markets.map((x) => x.text)).size, markets.length);
  for (const x of markets) {
    assert.ok(
      x.slug &&
        x.field &&
        x.text.length <= 120 &&
        pool.some((p) => p.icon === x.icon),
    );
  }
});
test("no paid call for rejected or exhausted invitations", async (t) => {
  const old = process.env.OPENROUTER_API_KEY;
  process.env.OPENROUTER_API_KEY = "mock";
  try {
    const f = t.mock.method(globalThis, "fetch", async () => {
      throw Error();
    });
    for (const [error, status] of [
      ["invite", 403],
      ["limit", 429],
    ]) {
      const req = new Request("https://localhost/api/tier", {
        method: "POST",
        body: JSON.stringify({ text: "A test prediction" }),
      });
      assert.equal(
        (await classify(req, { ip: "test", call: async () => ({ error }) }))
          .status,
        status,
      );
    }
    assert.equal(f.mock.calls.length, 0);
  } finally {
    if (old === undefined) delete process.env.OPENROUTER_API_KEY;
    else process.env.OPENROUTER_API_KEY = old;
  }
});
import { risk } from "./lib/risk.js";
test("risk standings use frozen labels, count only settled calls for accuracy and leave bingo points alone", () => {
  const items = ["Safe", "Bold", "Wild", "Wild", "Safe", undefined].map(
    (tier, i) => ({ text: "Pick " + i, rating: tier ? { tier } : null }),
  );
  const results = Object.fromEntries(
    ["confirmed", "confirmed", "confirmed", "busted", "review", "pending"].map(
      (status, i) => ["pick " + i, { status }],
    ),
  );
  assert.deepEqual(risk(items, results), {
    counts: [2, 1, 2],
    hits: [1, 1, 1],
    resolved: [1, 1, 2],
    points: 6,
    waiting: 1,
  });
  assert.equal(score(items.concat(Array(18).fill(null)), results).points, 30);
});

import { eventKey } from "./lib/events.js";
import groups from "./lib/equivalents.json" with { type: "json" };
import { readFileSync } from "node:fs";
test("review aliases match the database and preserve material differences", () => {
  const sql = readFileSync(new URL("./supabase/migrations/202612310011_shared_verdicts.sql", import.meta.url), "utf8");
  assert.deepEqual(JSON.parse(sql.split("$groups$")[1]), groups);
  for (const group of groups) assert.equal(new Set(group.map(eventKey)).size, 1);
  for (const [a,b] of [
    ["Bitcoin closes above $150,000 at least once in 2027","Bitcoin price exceeds $150,000"],
    ["Bitcoin price exceeds $150,000","Bitcoin trades above $150,000 on Coinbase in 2027"],
    ["Bitcoin price exceeds $150,000","Bitcoin price exceeds $180,000"],
    ["Launch by June","Launch by September"],
    ["Team wins","Team does not win"]
  ]) assert.notEqual(eventKey(a),eventKey(b));
  assert.equal(eventKey("  SPAIN  win the 2027 Women’s World Cup!"),eventKey("Spain wins the 2027 FIFA women’s world cup in Brazil"));
  const board = pool.slice(0,22).concat(groups[0].slice(0,2).map(text => ({text,icon:"🏆"})));
  assert.equal(items.safeParse(board).success,false);
});
