import { createClient } from "@supabase/supabase-js";
export async function GET(req) {
  const month = new URL(req.url).searchParams.get("month");
  if (!/^(?:[1-9]|1[012])$/.test(month))
    return new Response(null, { status: 400 });
  const cutoff = new Date(Date.UTC(2027, Number(month), 1))
    .toISOString()
    .slice(0, 10);
  const db = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    { auth: { persistSession: false } },
  );
  const { data, error } = await db.rpc("monthly_evidence", {
    gate: process.env.GUEST_GATE,
    cutoff,
  });
  if (error) return new Response(null, { status: 503 });
  return Response.json(data, {
    headers: { "Cache-Control": "public, max-age=30" },
  });
}
