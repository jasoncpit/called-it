# Called It! · 2027 prediction bingo

[Play the game](https://called-it-2027.vercel.app/) · [Standings](https://called-it-2027.vercel.app/?standings=1) · [Explore predictions](https://called-it-2027.vercel.app/?explore=1)

Pick 24 things you think will happen in 2027. Your friends and eight AI rivals are playing on the same 5×5 board format, with a free star in the middle. Every month, a web-enabled referee checks the predictions and publishes the evidence.

## Join a game

1. Open your private invitation link or paste the code on the home page. No account is required. Anyone can browse locked cards and standings.
2. Choose a nickname and write your first prediction. Use a public event with a clear outcome. “Spain wins the 2027 Women’s World Cup” is easier to check than “Spain has a good year.”
3. Add your own calls, borrow picks from **Explore**, or use **Lucky fill** for empty squares. Shuffle before locking if you want to change where your picks sit.
4. Select **Lock in card** and confirm. This consumes the invitation and publishes your nickname and predictions. Locked cards cannot be edited. Use **Share** to send your public card link.

Drafts live in this browser. Switching devices or clearing browser data can lose your draft or your connection to a locked card. Keep your invite private and save the public share link after locking. Draft text may be sent to OpenRouter for a rating, so keep personal information out of predictions.

## Season dates

All times are UTC.

| Milestone | When |
| --- | --- |
| Last chance to lock a card | 7 January 2027 at 23:59 |
| Events count | 8 January through 31 December 2027 |
| First review | 1 February 2027 at 00:05 |
| Subsequent reviews | First of each month at 00:05 through 1 January 2028 |
| Champion reveal | After the season ends and all calls have a final verdict |

## Scoring

**10 points** per hit and **50 extra points** per completed row, column or diagonal. The star completes lines but earns no points. A diagonal with four hits and the star earns 90 points. Tied leaders share the crown.

The risk table is separate. It shows the mix of predictions, accuracy among settled calls, and risk points. **Unhinged Oracle** goes to the players with the most confirmed Wild picks.

| Pre-season rating | Model estimate | Risk points per hit |
| --- | --- | ---: |
| Safe | Above 65% | 1 |
| Bold | 15% to 65% | 2 |
| Wild | Below 15% | 3 |

These are model estimates, not calibrated probabilities. The editor gives an immediate local estimate. After a one-second pause it asks Gemini 2.5 Flash Lite, with GPT-6 Luna as fallback. Locked cards use a saved model decision with a reason and timestamp. The original rating stays fixed as events unfold.

## How the referee works

Supabase Cron queues unresolved events in PGMQ. A worker asks GPT-6 Luna to search the web for dated evidence up to the monthly cutoff. Open a prediction on a locked card to see the verdict, reasoning and available sources.

| Verdict | Meaning |
| --- | --- |
| Hit | Evidence confirms the event. |
| Miss | Evidence rules it out or the deadline passed without the required outcome. |
| Pending | The event could still happen. |
| Needs review | Evidence is missing or ambiguous, or automatic checks failed. |

A decisive verdict needs a source. The app checks for citations but does not independently validate each source. Unresolved calls at year end need a human decision before the reveal.

### One decision per event

The monthly queue groups repeated text and [reviewed equivalents](lib/equivalents.json). For example, “Brazil wins” and “Brazil win” can refer to the same World Cup result. A bitcoin price crossing a threshold and a daily close above it are different events. Unrecognised paraphrases stay separate.

Each event gets one queue entry per month. Re-running a month skips entries already queued. A failed request may retry. One verdict and its sources feed every matching square, while each card keeps its own wording and position. Settled events leave the queue. The original 192 AI squares contain 190 distinct wordings and 168 review groups.

## Run locally

Use Node.js 24 and npm.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). With no Supabase URL, the app runs a local demo with sample rivals, simulated monthly outcomes and a year-end reveal. No credentials are needed. Run `node preview.mjs` to generate a standalone `Called-It.html`.

## Deploy a connected game

The frontend and API routes run on Next.js and Vercel. Supabase provides Postgres, Vault, Cron, PGMQ and outbound HTTP. Use separate projects and credentials for preview and production.

1. Create a Supabase project. Review the season dates and production hostname before deploying a fork. Apply [migrations](supabase/migrations) in filename order once to an empty database. Migrations 008 and 009 pin the worker URLs. Review the legacy hostname redirect in [next.config.js](next.config.js).
2. Copy `.env.example` to `.env.local` for local development. Configure the same variable names in the intended Vercel environment. Only the two `NEXT_PUBLIC_` values belong in browser code.
3. In Supabase Vault, set `called_guest_gate` and `called_worker_secret` to match the corresponding server secrets below. Set `called_worker_url` to the production HTTPS endpoint ending in `/api/review`. Keep scheduled jobs disabled on development databases.
4. Deploy the tested commit to Vercel. Check that the public site loads without a Vercel login and that a visitor can read standings but cannot submit a card.
5. Before entries close, send an authenticated POST to `/api/seed` with the worker bearer token. Each configured rival generates its own 24 picks. Retries skip existing rivals. This uses paid model calls.
6. Issue each player a separate invite. Generate 24 random bytes, encode them as 48 lowercase hex characters, and store only the SHA-256 hex digest of the **code string** plus a unique label in `called.passes`. Send the game URL with `#invite=<code>` privately. Revoke an unused pass by setting its `revoked` flag. The season permits 50 human players.

| Environment variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase publishable key |
| `GUEST_GATE` | Random server secret for the guest API, matching `called_guest_gate` |
| `CRON_SECRET` | Separate random worker secret, matching `called_worker_secret` |
| `OPENROUTER_API_KEY` | Server-only model access |
| `REFEREE_MODEL` | Web-capable referee, currently `openai/gpt-6-luna` |
| `RIVALS` | JSON object mapping display names to distinct OpenRouter model IDs |
| `TIER_MODEL`, `TIER_FALLBACK_MODEL` | Optional overrides for the primary and backup rating models |

Use independent 32-byte random secrets for the guest and worker gates. Never commit secrets, raw invitation codes or local environment files.

## Operations and tests

- **Ratings** — The primary timeout is 2.5 seconds and the fallback timeout is 4 seconds. The editor limits uncached requests to 30 per IP per minute and 100 per invitation per UTC day. Ratings share a 1,000-attempt daily limit. The monthly $10 reservation budget is an estimate. Configure a provider cap for a hard billing limit.
- **Monthly reviews** — Check `cron.job_run_details`, `public.reviews` and `public.snapshots` if a round stalls. The worker claims four events per request. After three unsuccessful attempts the next claim marks the event for review. The private ChatGPT monthly summary is configured separately from the repository.
- **Changing equivalences** — Keep the browser and database mappings aligned. Add a new migration when changing existing deployments. Review thresholds, dates and qualifiers before grouping claims. Keep groups stable once reviews start.
- **CI** — GitHub Actions runs the unit tests, Next.js build, guest browser tests with intercepted game requests and a Chromium demo walkthrough. The workflow publishes a downloadable demo artifact. Production deployment is separate.

```sh
npm test
npm run build
node preview.mjs
node check.mjs
```

For the connected UI test, build with a Supabase URL configured, serve on port 3241 and run `node guest-check.mjs` in another terminal. Run [the monthly queue test](supabase/tests/monthly.sql) only on a seeded development database with no real reviews. It rolls back sample decisions. The optional `compare-tiers.mjs` script makes billable calls.
