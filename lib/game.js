export const pool = `🚀 SpaceX lands on Mars
⚽ Arsenal win the league
🤖 OpenAI releases GPT-7
🎤 Rihanna drops an album
📱 Apple launches a foldable
💰 Bitcoin hits $200k
🌕 Humans walk on the Moon
🎮 GTA VI comes to PC
🏆 England win the Women's World Cup
🛸 NASA confirms alien life
🌡️ UK hits 40°C
🎬 A film grosses $3bn
🚗 Tesla launches UK robotaxis
🎧 Spotify hits 1bn users
🌋 Etna erupts
🪐 A new dwarf planet is named
🐼 London Zoo gets pandas
🏎️ Hamilton wins an F1 race
🦖 A new T. rex fossil is found
🍿 Netflix wins Best Picture
🎸 Oasis play Glastonbury
💷 UK base rate falls below 3%
🪩 ABBA release a single
🐋 A blue whale is seen off Wales
🛰️ An orbital hotel opens
🏀 NBA announces a new team
🎾 A Brit wins Wimbledon singles
🧊 Arctic sea ice hits record low
🛫 Concorde flies again
🌍 UN admits a new member
🎵 Beyoncé releases an album
🧠 Neuralink announces 100 implants
🎢 A 150m roller coaster opens
🚂 Eurostar adds a new destination
🍎 Apple buys a film studio
📚 A debut novel wins the Booker
🐕 A dachshund wins Crufts
🦩 Flamingos breed in the UK
🔭 Webb finds a new exoplanet
🛶 Oxford wins both Boat Races`
  .split("\n")
  .map((s) => ({ icon: s.split(" ")[0], text: s.slice(s.indexOf(" ") + 1) }));
export const key = (s) => s.trim().toLowerCase().replace(/\s+/g, " ");
export const draft = () =>
  pool
    .slice(0, 24)
    .map((x, i) => ([4, 7, 10, 14, 16, 19, 21, 23].includes(i) ? null : x));
export const shuffle = (a) => {
  a = [...a];
  for (let i = a.length - 1; i > 0; i--) {
    let j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
export const demoBots = ["GPT", "Claude", "Gemini", "Qwen"].map((name, i) => ({
  name,
  id: "bot" + i,
  model: "Sample card",
  items: Array.from(
    { length: 24 },
    (_, j) => pool[(j * 7 + i * 9) % pool.length],
  ),
}));
export const grid = (items) => [
  ...items.slice(0, 12),
  null,
  ...items.slice(12),
];
export function score(items, results) {
  const hits = grid(items).map(
    (x, i) => i === 12 || (!!x && results[key(x.text)]?.status === "confirmed"),
  );
  const n = hits.filter(Boolean).length - 1,
    rows = [0, 1, 2, 3, 4];
  const wins = [
    ...rows.map((i) => rows.map((j) => 5 * i + j)),
    ...rows.map((i) => rows.map((j) => 5 * j + i)),
    [0, 6, 12, 18, 24],
    [4, 8, 12, 16, 20],
  ].filter((line) => line.every((i) => hits[i]));
  return { n, wins, points: n * 10 + wins.length * 50 };
}
export const close = "2027-01-08T00:00:00.000Z",
  end = "2028-01-01T00:00:00.000Z";

// Curated 31 December 2026. Original game wording, no prices or trading links.
export const markets = [
  [
    "💰",
    "The Fed raises rates by 25 basis points in January 2027",
    "fed-decision-in-january-20260729233815502",
    "Economics",
  ],
  [
    "🤖",
    "An OpenAI model tops Arena’s Text leaderboard on 11 January 2027",
    "best-ai-model-on-january-11",
    "AI",
  ],
  [
    "🎬",
    "Dune: Part Three wins Best Picture at the 2027 Oscars",
    "oscars-2027-best-picture-winner-20260727173620857",
    "Film",
  ],
  ["🚀", "NASA launches Artemis III in 2027", "nasa-artemis-iii", "Space"],
  [
    "🏆",
    "The 49ers win Super Bowl LXI",
    "pro-football-2027-champion-20260729185915366",
    "NFL",
  ],
  [
    "⚽",
    "Spain win the 2027 Women’s World Cup",
    "fifa-womens-world-cup-2027-winner",
    "Football",
  ],
  [
    "🇫🇷",
    "François Hollande wins the 2027 French presidential election",
    "next-french-presidential-election",
    "Politics",
  ],
  [
    "🏆",
    "The Chicago Bears win Super Bowl LXI",
    "pro-football-2027-champion-20260729185915366",
    "NFL",
  ],
  [
    "⚽",
    "Brazil win the 2027 Women’s World Cup",
    "fifa-womens-world-cup-2027-winner",
    "Football",
  ],
  [
    "🇫🇷",
    "Christine Lagarde wins the 2027 French presidential election",
    "next-french-presidential-election",
    "Politics",
  ],
].map(([icon, text, slug, field]) => ({
  icon: icon === "🇫🇷" ? "🏆" : icon,
  text,
  slug,
  field,
}));
