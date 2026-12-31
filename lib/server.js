import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { key, pool } from "./game.js";
export const db = () =>
  createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
export const admin = (req) =>
  !!process.env.CRON_SECRET &&
  req.headers.get("authorization") === "Bearer " + process.env.CRON_SECRET;
export const items = z
  .array(
    z.object({
      text: z.string().trim().min(4).max(120),
      icon: z.enum(pool.map((x) => x.icon)),
    }),
  )
  .length(24)
  .refine((a) => new Set(a.map((x) => key(x.text))).size === 24);
export async function rows(d, table, order) {
  let data = [];
  for (;;) {
    const batch = await d
      .from(table)
      .select("*")
      .order(order)
      .order(table === "cards" ? "id" : "prediction")
      .range(data.length, data.length + 499)
      .throwOnError();
    data.push(...batch.data);
    if (batch.data.length < 500) return data;
  }
}
export async function ask(model, system, data, web = false) {
  if (!process.env.OPENROUTER_API_KEY || !model)
    throw Error("Missing model configuration");
  let res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + process.env.OPENROUTER_API_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: "system", content: system },
        { role: "user", content: JSON.stringify(data) },
      ],
      ...(web
        ? { plugins: [{ id: "web", max_results: 5 }] }
        : { response_format: { type: "json_object" } }),
    }),
    signal: AbortSignal.timeout(45000),
  });
  if (!res.ok) throw Error("OpenRouter " + res.status);
  let response = await res.json(),
    message = response.choices[0].message;
  let json = JSON.parse(
    message.content.replace(/^\s*```(?:json)?\s*|\s*```\s*$/g, ""),
  );
  let sources = [
    ...new Set(
      (message.annotations || [])
        .map((a) => a.url_citation?.url)
        .filter((u) => u?.startsWith("https://") && URL.canParse(u)),
    ),
  ];
  return { json, sources };
}
