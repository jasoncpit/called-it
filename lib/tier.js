import { pool, key } from "./game.js";
export const tiers = ["Safe", "Bold", "Wild"];
const labels = [
  2, 1, 1, 1, 1, 1, 1, 0, 1, 2, 1, 2, 1, 1, 0, 1, 2, 1, 0, 1, 1, 1, 2, 1, 2, 1,
  1, 1, 2, 1, 1, 1, 1, 1, 2, 1, 2, 0, 0, 1,
];
// A tiny nearest-neighbour text model. Human-labelled examples, not calibrated odds.
const examples = [
  [
    "Apple releases a new iPhone",
    "A new phone comes out",
    "The sun rises tomorrow",
    "London gets rain",
    "It rains in the UK",
    "New AI models are released",
    "SpaceX launches a rocket",
    "A football match is played",
    "Netflix releases a new series",
    "A heatwave hits Europe",
    "An earthquake occurs in Japan",
    "Christmas falls on December 25",
    "A new planet is discovered outside our solar system",
    "Taylor Swift plays a concert",
    "Bitcoin changes price",
    "Interest rates change",
    "A solar eclipse occurs",
    "It snows in Scotland",
    "An iPhone is announced",
    "An AI company raises funding",
  ],
  [
    "Arsenal win the Champions League",
    "England wins the World Cup",
    "Bitcoin hits $150k",
    "Taylor Swift releases an album",
    "A new prime minister is elected",
    "A recession hits the UK",
    "London sees snow on Christmas Day",
    "An AI agent wins a coding contest",
    "Apple releases smart glasses",
    "OpenAI releases a new flagship model",
    "A world record is broken in the 100m",
    "Tesla sells a humanoid robot",
    "SpaceX launches a crewed lunar mission",
    "A new country joins the EU",
    "The UK changes prime minister",
  ],
  [
    "Aliens visit Earth",
    "Extraterrestrial life is discovered",
    "Humans land on Mars",
    "A person walks on Mars",
    "Time travel is invented",
    "Bitcoin hits $1 million",
    "Bitcoin reaches $1m",
    "AI replaces all programmers",
    "Artificial general intelligence is achieved",
    "AGI is announced",
    "A cure for all cancers",
    "The world ends",
    "The moon explodes",
    "Pigs fly",
    "Dinosaurs return",
    "A dog becomes president",
    "Humans become immortal",
    "A permanent Moon colony opens",
    "An asteroid destroys Earth",
    "A city is built on Mars",
    "World peace is achieved",
    "Flying cars replace all cars",
    "Bitcoin goes to zero",
    "A trillion dollars in a day",
  ],
];
const features = (t) =>
  new Set(
    key(t)
      .replace(/\b(will|in|the|a|an|of|on|is|to|by|2027)\b/g, " ")
      .split(/[^a-z0-9$]+/)
      .filter(Boolean)
      .map((w) => w.replace(/s$/, "")),
  );
const train = [
  ...pool.map((p, i) => [p.text, labels[i]]),
  ...examples.flatMap((group, i) => group.map((t) => [t, i])),
].map(([text, i]) => ({ text, i, v: features(text) }));
const weights = new Map();
for (let { v } of train)
  for (let w of v) weights.set(w, (weights.get(w) || 0) + 1);
const mass = (v) =>
  [...v].reduce(
    (n, w) =>
      n + Math.log((train.length + 1) / (1 + (weights.get(w) || 0))) ** 2,
    0,
  );
export function estimate(text) {
  const words = features(text);
  let best = 0,
    index = 1;
  for (let { v, i, text: sample } of train) {
    if (key(text) === key(sample)) {
      index = i;
      best = 1;
      break;
    }
    const overlap =
      mass([...words].filter((w) => v.has(w))) /
      Math.sqrt(mass(v) * mass(words));
    if (overlap > best) {
      best = overlap;
      index = i;
    }
  }
  if (best < 0.32) index = 1;
  return {
    tier: tiers[index],
    reason:
      best < 0.32
        ? "No close match. Bold is the starting guess for unfamiliar calls."
        : [
            "Similar to recurring events or familiar milestones.",
            "Plausible, but the timing or outcome could easily go either way.",
            "Similar to rare events or major breakthroughs.",
          ][index],
    source: "Local estimate",
  };
}
