import test from "node:test";
import assert from "node:assert/strict";
import { pool, key, score } from "./lib/game.js";
import { judge } from "./lib/judge.js";
import { items, admin, ask } from "./lib/server.js";
import { standings, email } from "./lib/mail.js";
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
test("monthly preview includes link and excludes future scores", () => {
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
  let m = email(a, "2027-04-01", "https://example.com");
  assert.match(m.text, /0 pts/);
  assert.match(m.text, /standings=1/);
});
import { estimate } from "./lib/tier.js";
import { POST } from "./app/api/tier/route.js";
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
