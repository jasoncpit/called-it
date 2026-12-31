// Run against a local Next.js server built with NEXT_PUBLIC_SUPABASE_URL.
// Intercept game requests so the test never creates a real player.
import binary from "@sparticuz/chromium";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: await binary.executablePath(),
  args: ["--no-sandbox"],
});
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(6000);
  let mine;
  await page.route("**/api/game", async (route) => {
    if (route.request().method() === "POST") {
      mine = {
        ...route.request().postDataJSON(),
        id: "guest-test",
        locked: true,
      };
    }
    await route.fulfill({
      json: {
        allowed:
          !!mine ||
          route.request().headers()["x-bingo-invite"] === "a".repeat(48),
        mine,
        others: [],
        results: {},
        final: false,
      },
    });
  });
  await page.goto("http://127.0.0.1:3241");
  await page.getByText("Join the game →").waitFor();
  await page.goto("http://127.0.0.1:3241/?test=1#invite=" + "a".repeat(48));
  const click = (text) => page.getByText(text, { exact: true }).first().click();
  await click("Let’s play");
  await page.fill("input", "Alex");
  await page.locator(".pick .rank").first().click();
  await click("Lucky fill");
  await click("Lock in card");
  await click("Confirm & lock");
  await page.getByText("Locked", { exact: true }).waitFor();
  assert.equal(mine.name, "Alex");
  assert.equal(mine.items.length, 24);
  await page.reload();
  await page.getByText("Locked", { exact: true }).waitFor();
  await click("Leaderboard");
  assert.match(await page.locator(".rank").innerText(), /Alex/);
  await click("Risk points");
  assert.match(
    await page.locator(".risk").innerText(),
    /Bingo scores stay the same/,
  );
  await click("Accuracy");
  assert.match(await page.locator(".risk").innerText(), /settled predictions/);
  await click("Mix");
  assert.equal(
    await page.locator(".risk").evaluate((e) => e.scrollWidth <= e.clientWidth),
    true,
  );
  console.log("Guest flow passed");
} finally {
  await browser.close();
}
