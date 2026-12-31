import { createClient } from "@supabase/supabase-js";
import { createHash, createHmac, randomUUID } from "node:crypto";
import { z } from "zod";
export const digest = (s) => createHash("sha256").update(s).digest("hex");
export function player(req) {
  const gate = process.env.GUEST_GATE;
  if (!gate) throw Error("Missing configuration");
  const cookie = req.cookies?.get("called_guest")?.value;
  const guest = z.uuid().safeParse(cookie).success ? cookie : randomUUID();
  const pass =
    req.headers.get("x-bingo-invite") ||
    req.cookies?.get("called_pass")?.value ||
    "";
  const pass_hash = digest(pass);
  const ip = createHmac("sha256", gate)
    .update(req.headers.get("x-vercel-forwarded-for") || "local")
    .digest("hex");
  const db = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    { auth: { persistSession: false } },
  );
  return {
    guest,
    pass,
    ip,
    async call(op, args = {}) {
      if (op !== "public" && !/^[0-9a-f]{48}$/.test(pass))
        return { error: "invite" };
      const { data, error } = await db.rpc("play_bingo", {
        gate,
        op,
        guest,
        pass_hash,
        args,
      });
      if (error) throw Error("Game temporarily unavailable");
      return data;
    },
  };
}
