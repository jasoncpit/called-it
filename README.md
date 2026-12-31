# Called It! — 2027 prediction bingo

Node 22.12+ or 24. Run `npm ci` and `npm run dev`. Without a Supabase URL this opens a browser-only demo with fixture opponents. Use Lucky fill, lock the card, add friends from the profile menu and advance the simulator. Run `node preview.mjs` to generate a portable offline HTML demo.

## Connected deployment

Production runs at https://called-it-2027.vercel.app on a dedicated called-it-prod Supabase project. Preview uses a separate database and separate guest and worker credentials. Keep production cron active only on the live database. The legacy host redirects to the production address.

Use a separate Supabase dev project. Apply the SQL in supabase/migrations in filename order once (already applied in the original dev project). Copy .env.example to .env.local. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY (publishable key). Set GUEST_GATE to a random 32-byte hex secret and save the same secret as called_guest_gate in Supabase Vault. Guest players use a nickname and an HttpOnly cookie, with no email or login. One immutable card per browser cookie, not per person. Clearing cookies or switching browsers loses the association. Keep the public share URL to revisit a locked card. Locked cards are public. Submissions close at 00:00 UTC on 8 January. Qualifying events run from then through December 31. The referee checks the prior month on the first day of each month from February 2027 to January 2028 inclusive. All tied leaders share the crown.

Set Vercel environment variables for the desired target. Keep the remaining variables server-side. Set OPENROUTER_API_KEY, REFEREE_MODEL (a web-search compatible OpenRouter model ID), CRON_SECRET (random, 32+ characters) and RIVALS (JSON object mapping unique display names to distinct OpenRouter model IDs). To enter real AI players before close, POST /api/seed once with Authorization Bearer CRON_SECRET. Failed models can be retried without replacing submitted cards. This spends API credits. Each model plays independently using the same prompt. The database records prompt, requested model and timestamp.

In Supabase Vault set called_worker_url to the exact HTTPS /api/review URL pinned in migration 008 and called_worker_secret to CRON_SECRET. Update the dispatcher allowlist if changing domains. The public production worker checks its own bearer token. No Vercel bypass or Supabase service role is needed.

Generate a separate random 24-byte lowercase hexadecimal code for each player and store only the SHA-256 hex digest of the code string and a unique label in called.passes. Send the game URL with #invite= followed by that code. To revoke, set revoked to true for the label. A pass is consumed on lock. The public page shows locked cards and scores. Never commit invitation links. Guest names are unique and capped at 50 people.

Explore includes curated Polymarket prompts adapted to the season. Source event slugs are in lib/game.js. These are a dated snapshot, with no live odds. The Unhinged Oracle award uses frozen AI ratings across all live cards and awards no extra points.

Supabase Cron enqueues distinct unresolved predictions monthly. The once-per-minute dispatcher only calls the worker for ready jobs or completed rounds without a snapshot. Four messages per call, 180s visibility timeout, up to three model attempts. A fourth claim flags manual review. Scores are deterministic. The worker saves one snapshot per completed round. A separate ChatGPT scheduled task reads snapshots and reports the standings privately. Inspect public.snapshots and cron.job_run_details for failures.

## Dev limitations

Unresolved reviews block the final reveal. Inspect public.reviews and manually correct uncertain decisions with dated sources in the dev dashboard. Provider citations are required for resolved outcomes but not independently verified. Historical snapshots are immutable and manual corrections do not trigger a revised digest. Use nicknames and public predictions. There is no automated moderation or appeals interface.

## Verification

Run npm test, npm run build, node preview.mjs and node check.mjs (Chromium smoke test on Linux). The simulator never uses real predictions from AI services.

Twemoji SVGs © Twitter and other contributors, CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/), from @twemoji/svg. Nunito and Archivo Black via Fontsource, SIL OFL. See notices/.

## Continuous integration

Pushes and pull requests run the Node 24 tests, Next.js build and Chromium demo check. Each successful run includes a downloadable called-it-demo artifact. CI needs no API keys and never deploys.

## Safe, Bold and Wild

The editor gives an instant, uncalibrated local estimate from a small labelled sample using nearest-neighbour text similarity. Unfamiliar predictions default to Bold. The labels are advisory and never affect points. After one second without edits, the editor can send draft prediction text (including unsaved edits) to the server for a second estimate. With OPENROUTER_API_KEY configured the server asks TIER_MODEL, default google/gemini-2.5-flash-lite. If Flash-Lite times out after 2.5 seconds, fails, or returns an invalid response, the server tries TIER_FALLBACK_MODEL (default openai/gpt-6-luna, reasoning disabled) once with a 4-second timeout. If neither succeeds, the local estimate remains. The comparison script disables failover to measure each model independently. No web tools are used for classification. Supabase caches validated ratings by model pair and normalised prediction digest. Limits are 30 uncached requests per IP per minute, 100 per invitation per UTC day and 1,000 model attempts per day across the editor. The shared monthly $10 estimate reserves $0.0005 per rating attempt, $0.15 per rival and $0.015 per web review. These estimates are not a billing ceiling. Set a provider key cap separately.

Run `node --env-file=.env.local compare-tiers.mjs` to compare both models on six manually labelled examples (12 billable requests). This measures agreement and end-to-end latency, not forecast accuracy.

## Season ratings

Migration 009 queues distinct locked predictions. Supabase Cron calls the authenticated ratings worker while tasks remain before the season opens. The worker uses the editor classifier, caches validated results and freezes the first decision with model ID and timestamp. Failed calls retry at most five batches. Pending ratings earn no risk points. The secondary table awards one, two and three points for confirmed Safe, Bold and Wild events respectively. Accuracy shows hits divided by confirmed plus busted calls per tier. The original league and bingo totals are independent.
