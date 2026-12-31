import { score } from "./game.js";
import { rows } from "./server.js";
export function standings(cards, reviews, period) {
  const results = Object.fromEntries(
    reviews.filter((x) => x.period <= period).map((x) => [x.prediction, x]),
  );
  return cards
    .map((c) => {
      let { points, n, wins } = score(c.items, results);
      return {
        name: c.name,
        ai: !!c.model,
        points,
        hits: n,
        lines: wins.length,
      };
    })
    .sort((a, b) => b.points - a.points);
}
export function email(table, period, url) {
  const text = table
    .map((x) =>
      [
        1 + table.findIndex((y) => y.points === x.points),
        x.name.replace(/[\r\n]/g, " ") + (x.ai ? " (AI)" : ""),
        x.points + " pts",
        x.hits + " hits",
        x.lines + " lines",
      ].join("  ·  "),
    )
    .join("\n");
  return {
    subject: "Called It! | Leaderboard preview | " + period,
    text:
      "2027 BINGO — PRIVATE PREVIEW\n\nStandings as of " +
      period +
      " UTC\n\n" +
      text +
      "\n\nView standings and inspect cards\n" +
      new URL("/?standings=1", url).href,
  };
}
export async function notify(d) {
  const { data: periods } = await d.rpc("completed_rounds").throwOnError();
  for (const { period } of periods) {
    const [cards, reviews] = await Promise.all([
      rows(d, "cards", "created_at"),
      rows(d, "reviews", "period"),
    ]);
    const board = standings(cards, reviews, period);
    await d
      .from("snapshots")
      .upsert(
        { period, standings: board },
        { ignoreDuplicates: true, onConflict: "period" },
      )
      .throwOnError();
    const { RESEND_API_KEY, PREVIEW_TO, RESEND_FROM, APP_URL } = process.env;
    if (!RESEND_API_KEY || !PREVIEW_TO || !RESEND_FROM || !APP_URL) continue;
    const { data: s } = await d
      .from("snapshots")
      .select("*")
      .eq("period", period)
      .single()
      .throwOnError();
    if (s.sent_at) continue;
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + RESEND_API_KEY,
        "Content-Type": "application/json",
        "Idempotency-Key": "called-it-2027/" + period,
      },
      body: JSON.stringify({
        from: RESEND_FROM,
        to: [PREVIEW_TO],
        ...email(s.standings, period, APP_URL),
      }),
      signal: AbortSignal.timeout(7000),
    });
    if (!res.ok) throw Error("Resend " + res.status);
    await d
      .from("snapshots")
      .update({ sent_at: new Date().toISOString() })
      .eq("period", period)
      .throwOnError();
  }
}
