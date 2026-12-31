import { score } from "./game.js";
import { worker } from "./server.js";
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
export async function saveSnapshots() {
  const periods = await worker("rounds");
  if (!periods.length) return;
  const { cards, reviews } = await worker("standings");
  for (const period of periods)
    await worker("snapshot", {
      period,
      standings: standings(cards, reviews, period),
    });
}
