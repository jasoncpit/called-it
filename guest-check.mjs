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
  assert.deepEqual(await page.locator("nav button").allTextContents(), [
    "Standings",
    "Explore",
  ]);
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
  await click("Explore");
  await page.locator(".pickCard").first().waitFor();
  assert.equal(await page.locator(".pickCard").count(), 24);
  assert.equal(
    (await page.locator("body").innerText()).includes("Polymarket"),
    false,
  );
  await page.locator(".chips").getByText("Wild", { exact: true }).click();
  await page.locator(".pickCard").first().waitFor();
  assert.equal(await page.locator(".stamp:not(.Wild)").count(), 0);
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
    true,
  );
  await page.waitForTimeout(700);
  await page.screenshot({ path: "/tmp/explore.png" });
  await page.route("**/api/evidence?*", async (route) => {
    const first = mine.items[0].text.trim().toLowerCase().replace(/\s+/g, " ");
    const january = route.request().url().endsWith("month=1");
    await route.fulfill({
      json: {
        scheduled: january ? 1 : 0,
        complete: january,
        reviews: january
          ? [
              {
                prediction: first,
                reason: "Test evidence only",
                checked: "2027-02-01",
                status: "confirmed",
                sources: [
                  "https://example.org/evidence",
                  "javascript:alert(1)",
                ],
                model: "Test referee",
              },
            ]
          : [],
      },
    });
  });
  mine.items[0].rating = {
    tier: "Bold",
    reason: "Season rating rationale",
    model: "Fixture",
  };
  await page.reload();
  await page.locator(".chips").getByText("Wild").waitFor();
  assert.equal(await page.locator(".chips [aria-pressed=true]").innerText(), "Wild");
  await page.goBack();
  await page.getByText("Season standings").waitFor();
  await click("My card");
  await page.getByText("Locked", { exact: true }).waitFor();
  assert.deepEqual(await page.locator("nav button").allTextContents(), [
    "My card",
    "Leaderboard",
    "Explore",
  ]);
  await page.goto("http://127.0.0.1:3241/?reviews=1");
  await page.getByLabel("Review month").selectOption("1");
  await page.getByText("Test evidence only").waitFor();
  await page.locator(".prior").getByText("Bold").waitFor();
  await page.waitForTimeout(350);
  assert.equal(await page.locator(".receipt a").count(), 1);
  assert.equal(
    await page.locator(".receipt a").getAttribute("href"),
    "https://example.org/evidence",
  );
  await page.screenshot({ path: "/tmp/reviews.png" });
  await page.getByLabel("Review month").selectOption("2");
  await page.locator(".waiting").waitFor();
  assert.equal(await page.locator(".receipt").count(), 0);
  console.log("Guest flow passed");
} finally {
  await browser.close();
}
