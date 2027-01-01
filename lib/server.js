import { eventKey } from "./events.js";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { pool } from "./game.js";
export async function worker(op, payload = {}) {
  const gate = process.env.CRON_SECRET;
  if (!gate) throw Error("Missing worker configuration");
  const d = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
  const { data } = await d
    .rpc("called_worker", { gate, op, payload })
    .throwOnError();
  return data;
}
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
  .refine((a) => new Set(a.map((x) => eventKey(x.text))).size === 24);
export async function reserve(kind) {
  const db = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );
  const { data } = await db
    .rpc("worker_allowance", { gate: process.env.CRON_SECRET, kind })
    .throwOnError();
  if (!data) throw Error("Monthly budget reached");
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
      max_tokens: web ? 900 : 7200,
      ...(!web ? { stream: true, reasoning: { effort: "low" } } : {}),
      ...(model === "openai/gpt-6-luna"
        ? { reasoning: { effort: "none" } }
        : {}),
      messages: [
        { role: "system", content: system },
        { role: "user", content: JSON.stringify(data) },
      ],
      ...(web ? { plugins: [{ id: "web", max_results: 5 }] } : {}),
    }),
    signal: AbortSignal.timeout(web ? 45000 : 145000),
  });
  if (!res.ok) throw Error("OpenRouter " + res.status);
  let message;
  if (web) message = (await res.json()).choices[0].message;
  else {
    const data = await res.text();
    if (data.trimStart().startsWith("{"))
      message = JSON.parse(data).choices[0].message;
    else {
      const chunks = data
        .split("\n")
        .filter((line) => line.startsWith("data: {"))
        .map((line) => JSON.parse(line.slice(6)));
      message = {
        content: chunks
          .map((c) => c.choices?.[0]?.delta?.content || "")
          .join(""),
      };
    }
    if (!message?.content) throw Error("Empty generation");
  }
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
