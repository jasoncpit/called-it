import { createClient } from "@supabase/supabase-js";
import { admin } from "../../../lib/server.js";
import { classify } from "../../../lib/decision.js";
export const maxDuration = 90;
export async function POST(req) {
  if (!admin(req)) return new Response(null, { status: 401 });
  const db = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    { auth: { persistSession: false } },
  );
  async function rpc(op, payload = {}) {
    const { data } = await db
      .rpc("rate_card_batch", { gate: process.env.CRON_SECRET, op, payload })
      .throwOnError();
    return data;
  }
  const tasks = await rpc("claim");
  let saved = 0;
  const queue = tasks.slice();
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      while (queue.length) {
        const text = queue.shift();
        let id;
        const res = await classify(
          { json: async () => ({ text }), signal: req.signal },
          {
            call: async (op, args) => {
              if (op === "cache") return {};
              if (op === "tier") id = args.id;
              return rpc(op, args);
            },
          },
        );
        if (res.status === 200) {
          await rpc("save", { text, id, rating: await res.json() });
          saved++;
        }
      }
    }),
  );
  return Response.json({ claimed: tasks.length, saved });
}
