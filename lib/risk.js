import { key } from "./game.js";
import { tiers } from "./tier.js";

export function risk(items, results) {
  const counts = [0, 0, 0],
    hits = [0, 0, 0],
    resolved = [0, 0, 0];
  let points = 0,
    waiting = 0;
  for (const item of items) {
    if (!item) continue;
    const i = tiers.indexOf(item.rating?.tier);
    if (i < 0) {
      waiting++;
      continue;
    }
    counts[i]++;
    const status = results[key(item.text)]?.status;
    if (status === "confirmed" || status === "busted") resolved[i]++;
    if (status === "confirmed") {
      hits[i]++;
      points += i + 1;
    }
  }
  return { counts, hits, resolved, points, waiting };
}
