import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { items } from "../../../lib/server";
import { key, close } from "../../../lib/game";
import { z } from "zod";
export const dynamic = "force-dynamic";
async function handle(req) {
  const gate = process.env.GUEST_GATE;
  if (!gate)
    return new Response("Guest play is not configured.", { status: 503 });
  const cookie = req.cookies.get("called_guest")?.value;
  const guest = z.uuid().safeParse(cookie).success
    ? cookie
    : crypto.randomUUID();
  const d = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    { auth: { persistSession: false } },
  );
  let args = { gate, guest };
  if (req.method === "POST") {
    if (
      !req.headers.get("content-type")?.includes("application/json") ||
      req.headers.get("sec-fetch-site") === "cross-site"
    )
      return new Response("Invalid submission.", { status: 403 });
    if (new Date().toISOString() >= close)
      return new Response("Submissions are closed.", { status: 403 });
    const card = z
      .object({ items, name: z.string().trim().min(1).max(24) })
      .safeParse(await req.json().catch(() => null));
    if (!card.success)
      return new Response("Invalid name or predictions.", { status: 400 });
    args.player = card.data.name;
    args.picks = card.data.items;
  }
  const { data: id, error: guestError } = await d.rpc("guest_card", args);
  if (guestError)
    return new Response("Guest card unavailable. Please retry.", {
      status: 503,
    });
  const { data, error } = await d.rpc("read_season");
  if (error) return new Response("Could not read the season.", { status: 503 });
  const { cards, results, ended } = data;
  const final =
    ended &&
    !!cards.length &&
    cards.every((c) =>
      c.items.every((x) =>
        ["confirmed", "busted"].includes(results[key(x.text)]?.status),
      ),
    );
  const out = NextResponse.json(
    {
      mine: cards.find((x) => x.id === id),
      others: cards.filter((x) => x.id !== id),
      results,
      final,
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
  if (guest !== cookie)
    out.cookies.set("called_guest", guest, {
      httpOnly: true,
      sameSite: "lax",
      secure: req.nextUrl.protocol === "https:",
      path: "/",
      maxAge: 34560000,
    });
  return out;
}
export { handle as GET, handle as POST };
