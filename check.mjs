import assert from "node:assert/strict";
import binary from "@sparticuz/chromium";
import { chromium } from "playwright-core";
const b = await chromium.launch({
  executablePath: await binary.executablePath(),
  args: ["--no-sandbox"],
});
const p = await b.newPage({ viewport: { width: 1280, height: 960 } });
const errors = [];
p.on("pageerror", (error) => errors.push(error.message));
await p.goto(process.argv[2] || "file://" + process.cwd() + "/Called-It.html");
await p.getByText("Let’s play", { exact: true }).click();
await p.fill("input", "Jason");
await p.locator(".pick .rank").first().click();
await p.waitForSelector(".board");
await p.waitForTimeout(450);
await p.screenshot({ path: "/tmp/board.png" });
await p.setViewportSize({ width: 390, height: 850 });
await p.screenshot({ path: "/tmp/mobile.png" });
p.setDefaultTimeout(6500);
const click = (t) => p.getByText(t, { exact: true }).first().click();
await click("Add");
for (const [text, tier] of [
  ["Apple releases a new iPhone", "Safe"],
  ["Liverpool win the league", "Bold"],
  ["Aliens invade Earth", "Wild"],
]) {
  await p.fill("textarea", text);

  await p.locator(".chosen").getByText(tier, { exact: true }).waitFor();
}
await p.waitForTimeout(900);
await p.screenshot({ path: "/tmp/meter.png" });
await click("Save prediction");
await click("Aliens invade Earth");
await p.locator(".chosen").getByText("Wild", { exact: true }).waitFor();
await p.fill("textarea", "Britain launches a rocket");
await click("Save prediction");
await click("Lucky fill");
await click("Lock in card");
await click("Confirm & lock");
await click("Next month");
await click("Finale");
await click("Full standings");
await p.reload();
await click("Leaderboard");
await click("Reveal champion");
await click("Full standings");
await p.click(".profile");
await click("Add local player");
await click("Lucky fill");
await click("Lock in card");
await click("Confirm & lock");
await click("Leaderboard");
assert.equal(await p.locator(".rank").count(), 6);
assert.deepEqual(errors, []);
await b.close();
