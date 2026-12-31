import { worker, reserve, admin, ask, items } from "../../../lib/server.js";
import { pool, close } from "../../../lib/game.js";
export const maxDuration = 180;
export async function POST(req) {
  if (!admin(req)) return new Response(null, { status: 401 });
  if (new Date().toISOString() >= close)
    return new Response("Closed", { status: 403 });
  const models = JSON.parse(process.env.RIVALS || "{}");
  const data = await worker("models");
  const prompt =
    'Make exactly 24 distinct, creative, objectively web-verifiable predictions for 8 January to 31 December 2027 UTC. Mix sport, science, technology, economics, entertainment and world events. Use specific names and thresholds. English, under 65 characters per prediction. Respond only with JSON {"items":[{"icon":"🚀","text":"..."}]}. Choose icons from ' +
    pool.map((x) => x.icon).join(" ");
  let runs = await Promise.allSettled(
    Object.entries(models)
      .filter(([, m]) => !data.includes(m))
      .map(async ([name, model]) => {
        await reserve("seed");
        const { json } = await ask(model, prompt, "Predict now").catch((e) => {
          console.warn(
            name,
            e.name,
            e.cause?.code,
            e.name === "TypeError" ? e.message.slice(0, 65) : "",
          );
          throw e;
        });
        await worker("rival", {
          name,
          model,
          prompt,
          items: items.parse(
            json.items.map((x, i) => ({
              text: x.text,
              icon: pool.some((p) => p.icon === x.icon)
                ? x.icon
                : pool[i % pool.length].icon,
            })),
          ),
        });
        return name;
      }),
  );
  return Response.json(
    runs.map(
      (r) =>
        r.value ||
        (r.reason?.message?.startsWith("OpenRouter ")
          ? r.reason.message
          : r.reason?.name || "generation failed"),
    ),
    { status: runs.some((x) => x.status === "rejected") ? 502 : 200 },
  );
}
