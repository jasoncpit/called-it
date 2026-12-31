import { createClient } from "@supabase/supabase-js";
import { items } from "../../../lib/server";
import { key, close } from "../../../lib/game";
import { z } from "zod";
export const dynamic = "force-dynamic";
async function handle(req) {
  const token = req.headers.get("authorization")?.split(" ")[1];
  const d = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      global: { headers: token ? { Authorization: "Bearer " + token } : {} },
      auth: { persistSession: false },
    },
  );
  if (req.method === "POST") {
    if (!token) return new Response("Sign in again.", { status: 401 });
    if (new Date().toISOString() >= close)
      return new Response("Submissions are closed.", { status: 403 });
    let parsed = z
      .object({ items, name: z.string().trim().min(1).max(24) })
      .safeParse(await req.json().catch(() => null));
    if (!parsed.success)
      return new Response("Invalid name or predictions.", { status: 400 });
    let { error } = await d.rpc("submit_card", {
      player: parsed.data.name,
      picks: parsed.data.items,
    });
    if (error)
      return new Response("Submission failed. Check your session.", {
        status: 400,
      });
  }
  const { data, error } = await d.rpc("read_season");
  if (error) return new Response("Could not read the season.", { status: 503 });
  const { cards, results, ended } = data;
  let final =
    ended &&
    !!cards.length &&
    cards.every((c) =>
      c.items.every((x) =>
        ["confirmed", "busted"].includes(results[key(x.text)]?.status),
      ),
    );
  return Response.json(
    {
      mine: cards.find((x) => x.mine),
      others: cards.filter((x) => !x.mine),
      results,
      final,
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
export { handle as GET, handle as POST };
