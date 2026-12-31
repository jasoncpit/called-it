import { db, admin, ask, items } from "../../../lib/server";
import { pool, close } from "../../../lib/game";
export const maxDuration = 60;
export async function POST(req) {
  if (!admin(req)) return new Response(null, { status: 401 });
  if (new Date().toISOString() >= close)
    return new Response("Closed", { status: 403 });
  const models = JSON.parse(process.env.RIVALS || "{}");
  const d = db(),
    { data } = await d.from("cards").select("model").throwOnError();
  const prompt =
    'Make exactly 24 distinct, creative, objectively web-verifiable predictions for 8 January to 31 December 2027 UTC. Mix sport, science, technology, economics, entertainment and world events. Use specific names and thresholds. English, under 65 characters per prediction. Respond only with JSON {"items":[{"icon":"🚀","text":"..."}]}. Choose icons from ' +
    pool.map((x) => x.icon).join(" ");
  let runs = await Promise.allSettled(
    Object.entries(models)
      .filter(([, m]) => !data.some((x) => x.model === m))
      .map(async ([name, model]) => {
        const { json } = await ask(model, prompt, "Predict now");
        await d
          .from("cards")
          .insert({ name, model, prompt, items: items.parse(json.items) })
          .throwOnError();
        return name;
      }),
  );
  return Response.json(
    runs.map((r) => r.value || "generation failed"),
    { status: runs.some((x) => x.status === "rejected") ? 502 : 200 },
  );
}
