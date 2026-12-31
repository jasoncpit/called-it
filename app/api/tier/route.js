import { player } from "../../../lib/access.js";
import { classify } from "../../../lib/decision.js";
export async function POST(req) {
  if (req.headers.get("sec-fetch-site") === "cross-site")
    return new Response(null, { status: 403 });
  try {
    return await classify(req, player(req));
  } catch {
    return new Response(null, { status: 503 });
  }
}
