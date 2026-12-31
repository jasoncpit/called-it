import test from "node:test";
import assert from "node:assert/strict";
import { pool, key, score } from "./lib/game.js";
import { judge } from "./lib/judge.js";
import { items, admin } from "./lib/server.js";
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
