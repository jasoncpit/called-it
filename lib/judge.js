import { z } from "zod";
export function judge({ json, sources }, period) {
  const { status, reason } = z
    .object({
      status: z.enum(["pending", "confirmed", "busted", "review"]),
      reason: z.string().min(5).max(1200),
    })
    .parse(json);
  if (
    (["busted", "confirmed"].includes(status) && !sources.length) ||
    (period === "2028-01-01" && status === "pending")
  )
    return {
      status: "review",
      reason: "Insufficient evidence for a final decision.",
      sources,
    };
  return { status, reason, sources };
}
