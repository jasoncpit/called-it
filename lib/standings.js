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
export async function saveSnapshots(d) {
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
  }
}
