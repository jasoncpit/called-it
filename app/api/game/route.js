import { NextResponse } from "next/server";
import { player } from "../../../lib/access";
import { items } from "../../../lib/server";
import { key, close } from "../../../lib/game";
import { z } from "zod";
export const dynamic = "force-dynamic";
async function handle(req) {
  try {
    const { guest, pass, call } = player(req);
    let info;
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
        return new Response("Check your name and use 24 distinct predictions.", { status: 400 });
      info = await call("submit", card.data);
      if (info.error)
        return new Response(
          {
            name: "That nickname is taken. Try another.",
            full: "All 50 player places are filled.",
            locked: "This browser already has a card.",
          }[info.error] || "This invitation is unavailable.",
          { status: 409 },
        );
    } else info = await call("session");
    const { cards, results, ended } = await call("public");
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
        allowed: !info.error,
        mine: cards.find((x) => x.id === info.id),
        others: cards.filter((x) => x.id !== info.id),
        results,
        final,
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
    if (!info.error) {
      const options = {
        httpOnly: true,
        sameSite: "lax",
        secure: req.nextUrl.protocol === "https:",
        path: "/",
        maxAge: 34560000,
      };
      out.cookies.set("called_guest", guest, options);
      out.cookies.set("called_pass", pass, options);
    }
    return out;
  } catch {
    return new Response("Game unavailable. Please try again.", { status: 503 });
  }
}
export { handle as GET, handle as POST };
