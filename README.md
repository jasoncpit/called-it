# Called It! — 2027 prediction bingo

Node 22.12+ or 24. Run `npm ci` and `npm run dev`. Without a Supabase URL this opens a browser-only demo with fixture opponents. Use Lucky fill, lock the card, add friends from the profile menu and advance the simulator. Run `node preview.mjs` to generate a portable offline HTML demo.

## Connected development

Use a separate Supabase dev project. Apply the SQL in supabase/migrations in filename order once (already applied in the original dev project). Copy .env.example to .env.local. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY (publishable key). Set GUEST_GATE to a random 32-byte hex secret and save the same secret as called_guest_gate in Supabase Vault. Guest players use a nickname and an HttpOnly cookie, with no email or login. One immutable card per browser cookie, not per person. Clearing cookies or switching browsers loses the association. Keep the public share URL to revisit a locked card. Locked cards are public. Submissions close at 00:00 UTC on 8 January. Qualifying events run from then through December 31. The referee checks the prior month on the first day of each month from February 2027 to January 2028 inclusive. All tied leaders share the crown.

For Vercel use Preview environment variables only. Do not promote. Keep the remaining variables server-side. Set SUPABASE_SERVICE_ROLE_KEY, OPENROUTER_API_KEY, REFEREE_MODEL (a web-search compatible OpenRouter model ID), CRON_SECRET (random, 32+ characters) and RIVALS (JSON object mapping unique display names to distinct OpenRouter model IDs). To enter real AI players before close, POST /api/seed once with Authorization Bearer CRON_SECRET. Failed models can be retried without replacing submitted cards. This spends API credits. Each model plays independently using the same prompt. The database records prompt, requested model and timestamp.

Set APP_URL to the dev preview origin, PREVIEW_TO to the organiser's Gmail, RESEND_API_KEY and RESEND_FROM to a sender authorised by Resend. In Supabase Vault create called_worker_url (full reachable HTTPS preview URL ending in /api/review) and called_worker_secret (same value as CRON_SECRET). If Vercel deployment protection is on, configure a preview automation bypass for this worker URL only, kept in Vault. Wait to configure Vault until credentials are ready. No Vercel cron is needed.

Supabase Cron enqueues distinct unresolved predictions monthly. The once-per-minute dispatcher only calls the worker for ready jobs or unsent rounds. Four messages per call, 180s visibility timeout, up to three model attempts. A fourth claim flags manual review. Scores are deterministic. One private Resend message per completed round with a stable idempotency key and delivery timestamp. Page views and demo edits never send mail. Missing mail settings leave the snapshot pending. Inspect public.snapshots and cron.job_run_details for failures.

## Dev limitations

Unresolved reviews block the final reveal. Inspect public.reviews and manually correct uncertain decisions with dated sources in the dev dashboard. Provider citations are required for resolved outcomes but not independently verified. Historical snapshots are immutable and manual corrections do not trigger a revised digest. No moderation, appeals UI, private leagues or rate limits yet. Keep this a small trusted pilot. Before opening public access review abuse controls and model spend caps.

## Verification

Run npm test, npm run build, node preview.mjs and node check.mjs (Chromium smoke test on Linux). The simulator never uses real predictions from AI services.

Twemoji SVGs © Twitter and other contributors, CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/), from @twemoji/svg. Nunito and Archivo Black via Fontsource, SIL OFL. See notices/.

## Continuous integration

Pushes and pull requests run the Node 24 tests, Next.js build and Chromium demo check. Each successful run includes a downloadable called-it-demo artifact. CI needs no API keys and never deploys.

## Safe, Bold and Wild

The editor gives an instant, uncalibrated local estimate from a small labelled sample using nearest-neighbour text similarity. Unfamiliar predictions default to Bold. The labels are advisory and never affect points. After 650 ms without edits, the editor can send draft prediction text (including unsaved edits) to the server for a second estimate. With OPENROUTER_API_KEY configured the server asks TIER_MODEL, default google/gemini-2.5-flash-lite. If Flash-Lite times out after 2.5 seconds, fails, or returns an invalid response, the server tries TIER_FALLBACK_MODEL (default openai/gpt-6-luna, reasoning disabled) once with a 4-second timeout. If neither succeeds, the local estimate remains. The comparison script disables failover to measure each model independently. No web tools are used for classification. Results are cached in memory only, so estimates can change across sessions. A per-instance request limit is intended for development only. Set a provider spend limit before enabling wider access.

Run `node --env-file=.env.local compare-tiers.mjs` to compare both models on six manually labelled examples (12 billable requests). This measures agreement and end-to-end latency, not forecast accuracy.
