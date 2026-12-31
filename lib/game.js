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
