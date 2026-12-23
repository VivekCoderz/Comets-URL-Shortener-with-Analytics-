# Comets URL Shortener

Short, readable links with custom QR codes, one-click sharing and click analytics.
Built by **Team Comets** (Elite Batch, Project 1): Tripti Mittal and Vivek Garg.

![CI](https://github.com/VivekCoderz/Comets-URL-Shortener-with-Analytics-/actions/workflows/ci.yml/badge.svg)

## Features

- **Short links**: random 7-character codes or custom aliases (case-insensitive, reserved words blocked), guest links without an account, duplicate detection.
- **Link rules**: expiry date, click limit (exact under concurrency, Redis `INCR`), password protection with brute-force lockout, enable/disable, soft delete.
- **Fast redirects**: Redis cache in front of MongoDB, 302 so every visit counts, click events queued in Redis and written to MongoDB in batches by a cron flush (the redirect never waits for the database).
- **Analytics**: total, unique (salted visitor hash, the raw IP is never stored) and QR clicks; bots and refreshes filtered out; daily chart in Indian time; country, city, device, browser, OS and referrer breakdowns; account-wide overview dashboard; CSV export (Pro).
- **Custom QR codes**: colours, dot style and an uploaded logo, PNG download.
- **Print-ready QR designs**: menu, Google review, Instagram and visiting card with the link's QR inside, in English or Hindi; PDF with 3 mm bleed or PNG, made in the browser (`lib/qrTemplates.js`, `components/QrTemplates.jsx`).
- **Public REST API** (`/api/v1`): scoped API keys (stored as SHA-256 hashes), per-key rate limits with `X-RateLimit-*` headers, **OpenAPI 3.1 spec** at `/api/v1/openapi.json` and **interactive docs with a live "Try it" console** at `/docs`.
- **Safety**: Cloudflare malware/phishing filter (checks the domain) on create, and a weekly re-check by the cron job for links clicked in the last 30 days, other shorteners blocked, SSRF guard (no private/local/IP-literal or credential URLs), login rate limit, strict security headers + CSP.
- **Plans**: Free and Pro (`/pricing`, test-mode switch) with plan-based link quota, key count and API rate limits.
- **Link Guardian**: every destination gets a 0–100 risk score with readable reasons (look-alike brands such as `paypal-login.xyz`, raw IPs, punycode, program downloads, hidden redirects…), worked out from the URL text only: the server never opens a possibly harmful page. A warning, never a block (only the Cloudflare malware/phishing filter blocks). Visitors can report a link at `/report` (rate-limited, one report per person per link); the owner sees scores and reports on `/dashboard/guardian`.
- **Smart routing**: per-link rules by device, OS or country ("iPhone → App Store"), an A/B split over 2–4 URLs by weight with real per-variant results, a scheduled start time and a fallback URL that replaces the "expired" page.
- **Smart insights**: week-over-week trend, a 7-day forecast (least-squares trend with a likely range, labelled as an estimate), spikes (z-score), the best hour to share (IST) and rising links, all computed from real clicks in `lib/insights.js`. Cards only appear when the data supports them.
- **Admin page** (`/dashboard/admin`, emails in `ADMIN_EMAILS`): who is on the site right now, where they came from (Instagram, LinkedIn, Google…), country, pages and actions, most used services, sign-ups per source. Updates by itself. Our own visits only, no cookies, deleted after 90 days.
- **Email alerts**: "first click on your link" and a Monday report, sent through the team's Gmail account by the same every-minute cron. Each can be turned off on `/dashboard/emails` or from a link in the email. Off until the Gmail keys are set.
- **Activity log**: logins, failed logins, API key, plan and link changes on `/dashboard/activity` (90 days, salted IP hash only).
- **Productivity**: UTM builder with quick picks in the link form, and a Ctrl+K command palette to jump to any page or find a link.
- **Continue with Google**: OAuth 2.0 code flow with PKCE, state and nonce; Google's ID token verified with `jose` (no extra package). Hidden until the Google keys are set.
- **SEO**: `/sitemap.xml`, `/robots.txt`, web manifest, per-page titles and canonical URLs, JSON-LD (Organization, WebSite, WebApplication, FAQ, HowTo), landing pages `/features` and `/qr-code-generator`, private pages `noindex`.
- **Legal**: `/privacy`, `/terms`, `/acceptable-use` (written to match what the code really does; have them reviewed before launch).

## Architecture

```mermaid
flowchart LR
  V[Visitor] -->|GET /code| R[Redirect route]
  R -->|cache hit| RC[(Upstash Redis<br/>link cache)]
  R -->|cache miss| M[(MongoDB Atlas)]
  R -->|INCR click limit| RC
  R -->|after(): push event| Q[(Redis click queue)]
  R -->|302| D[Destination]
  C[Scheduler<br/>cron-job.org / QStash] -->|POST /api/cron/flush-clicks| F[Flush]
  F -->|pop batch| Q
  F -->|insert clicks + $inc DailyStat| M
  F -->|weekly safety re-check| G[Cloudflare DNS filter]
  U[Dashboard user] -->|JWT cookie| API[Route handlers /api]
  A[Other apps] -->|Bearer sk_ key| V1[/api/v1/]
  API --> M
  V1 --> M
```

Why this shape: the redirect is the hot path, so it only touches Redis; MongoDB writes happen in batches off the request path, and dashboards read pre-aggregated `DailyStat` documents instead of scanning raw clicks.

## Tech stack

| Part | Tool |
|---|---|
| Frontend + backend | Next.js 16 (App Router, Cache Components, React Compiler), React 19, JavaScript |
| Styling | Tailwind CSS 4 |
| Database | MongoDB Atlas (free tier) with Mongoose; TTL index on raw clicks (180 days) |
| Cache, queues, rate limits | Upstash Redis (free tier) |
| Validation | Zod 4 (every input, on the server) |
| Auth | JWT (jose, HS256) in an httpOnly cookie, bcrypt password hashes |
| Charts | Recharts |
| QR codes / images | qrcode, sharp |
| Tests | Vitest (330+ tests against real MongoDB + Redis) |
| CI | GitHub Actions: lint, tests, seed + stats check, production build |
| Hosting | Vercel, functions in Mumbai (`bom1`, set in `vercel.json`) next to MongoDB and Redis; a scheduler (cron-job.org or Upstash QStash) calls the click flush every minute |

## Security

| Threat | What we do |
|---|---|
| Stolen passwords | bcrypt hashes; login/signup limited to 10 tries per 15 minutes per IP; 10 wrong passwords for one email lock that email for 1 hour, from any IP |
| CSRF | `SameSite=Lax` cookie, plus `proxy.js` refuses cookie-authenticated API writes whose `Origin` / `Sec-Fetch-Site` is another site (403) |
| Google sign-in | PKCE + state (login CSRF) + nonce (replay); only verified Google emails; linking Google to an existing email account removes its password and signs out every old session (account pre-hijacking) |
| Signing out everywhere | Every login cookie carries the account's `sessionVersion`; raising it makes all older cookies stop working |
| Reporting a hole | `/.well-known/security.txt` (RFC 9116) |
| Session theft | JWT in an `httpOnly`, `SameSite=Lax`, `Secure` (in production) cookie |
| Probing other users' links | Someone else's link always answers **404**, never 403 |
| Password-protected links | Password only in the POST body; 5 wrong tries lock the IP for 10 minutes |
| Phishing/malware links | Cloudflare's malware/phishing filter on create + weekly re-check of links clicked in the last 30 days (checks the domain, not the single page); unsafe links go to a warning page |
| SSRF / abuse via destinations | `localhost`, private and link-local IPs, single-label hosts, `user:pass@` URLs, our own domain and other shorteners are refused |
| API key leaks | Keys shown once, stored only as SHA-256; scopes; per-key rate limit; revocable |
| Clickjacking, XSS, sniffing | CSP, `X-Frame-Options: DENY`, `nosniff`, HSTS, strict `Referrer-Policy`, `Permissions-Policy` |
| CSV/formula injection in exports | Cells starting with `= + - @` are prefixed with `'` |
| Privacy | The raw IP is never stored: only SHA-256(IP + UA + secret salt + day); raw clicks expire after 180 days, visits to our own pages after 90 |
| Race conditions | Click limit, daily link quota and rate limits all use atomic Redis `INCR` |

## Going live: Google sign-in and Search Console

1. **Google sign-in**: Google Cloud Console → APIs & Services → Credentials → *Create OAuth client ID* (Web application). Authorized redirect URI: `<NEXT_PUBLIC_BASE_URL>/api/auth/google/callback`. Put the values in `NEXT_PUBLIC_GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` (Vercel → Settings → Environment Variables), then redeploy (the button is built into the page).
2. **Search Console**: add the site as a URL-prefix property, pick *HTML tag*, put only the `content` value in `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION`, redeploy, verify, then submit `/sitemap.xml`.
3. Optional: `NEXT_PUBLIC_CONTACT_EMAIL` for the legal pages and `security.txt`.
4. **Emails to users** (optional): on the Gmail account that should send them, turn on 2-Step Verification, create an app password at <https://myaccount.google.com/apppasswords>, put the address in `GMAIL_USER` and the 16 letters in `GMAIL_APP_PASSWORD` (Vercel, *Production* only), then redeploy. Gmail allows about 500 emails a day; we stop at 240 (`lib/emailAlerts.js`). Emails go out from the `/api/cron/flush-clicks` run, so the scheduler must be calling it.

## Run it on your laptop

You need **Node.js 20.9 or newer** (check with `node -v`) and Git.

### 1. Clone and install

```bash
git clone https://github.com/VivekCoderz/Comets-URL-Shortener-with-Analytics-.git
cd Comets-URL-Shortener-with-Analytics-
npm install
```

### 2. Get the database values

**Quickest: Docker.** `docker compose up -d` starts MongoDB, Redis and an Upstash-compatible REST proxy on your laptop. Use the values written at the top of `docker-compose.yml` in `.env.local` and skip to step 4.

**Or use the free cloud services:**

The app needs a MongoDB database and a Redis database. If a teammate has already set them up, ask them for the values privately (never in a public chat or in Git). Otherwise create your own free accounts:

**MongoDB Atlas**

1. Sign up at [mongodb.com/cloud/atlas](https://www.mongodb.com/cloud/atlas) and create a free **M0** cluster.
2. Go to **Database Access** and add a database user with a username and password.
3. Go to **Network Access** and add the IP address you will connect from.
4. Go to **Connect → Drivers** and copy the connection string. It looks like:
   `mongodb+srv://<user>:<password>@<cluster>.mongodb.net/`
5. Add the database name `comets-url-shortener` at the end of it.

**Upstash Redis**

1. Sign up at [upstash.com](https://upstash.com) and create a **Redis** database.
2. Open the database and find the **REST API** section.
3. Copy the **UPSTASH_REDIS_REST_URL** and **UPSTASH_REDIS_REST_TOKEN** values.

### 3. Add the values to `.env.local`

Make your own copy of the example file:

```bash
cp .env.example .env.local
```

Open `.env.local` and replace each placeholder with your real value:

| Variable | Where it comes from |
|---|---|
| `MONGODB_URI` | MongoDB Atlas connection string (step 2) |
| `UPSTASH_REDIS_REST_URL` | Upstash → REST API |
| `UPSTASH_REDIS_REST_TOKEN` | Upstash → REST API |
| `NEXT_PUBLIC_BASE_URL` | `http://localhost:3000` on your laptop |
| `JWT_SECRET` | Any random string, at least 32 characters (signs the login cookie) |
| `VISITOR_HASH_SALT` | Any random string, at least 32 characters (click analytics visitor hash) |
| `CRON_SECRET` | Optional locally; at least 16 characters. The scheduler sends it to `POST /api/cron/flush-clicks` |

> **`.env.example` vs `.env.local`:** `.env.example` is committed to Git and only shows *which* variables are needed, with fake values. `.env.local` holds your *real* secrets, is read by Next.js when the app starts, and is ignored by Git so it is never pushed to GitHub.

### 4. Start the app

```bash
npm run dev
```

Open http://localhost:3000, then http://localhost:3000/api/health. You should see:

```json
{ "status": "ok", "mongodb": { "ok": true, ... }, "redis": { "ok": true, ... }, "safeBrowsing": { "ok": true } }
```

`safeBrowsing` is the link safety check (Cloudflare's malware/phishing filter, no key needed). It is `false` when the last lookup failed; new links are then saved as `unchecked` and checked later.

Want data in the charts straight away? `npm run seed` creates a demo account (`demo@comets.local` / `demo-password-123`) with 5 links and 30 days of clicks. It only runs against a local database.

If a part says `"ok": false`, its `error` field tells you what is wrong (usually a wrong value in `.env.local` or your IP not allowed in Atlas).

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the development server |
| `npm run build` | Production build (also checks the code compiles) |
| `npm run start` | Run the production build |
| `npm run lint` | ESLint |
| `npm test` | Run the Vitest tests in `tests/` (uses the database in `.env.local`) |
| `npm run seed` | Demo account + links + 30 days of clicks (local database only) |
| `npm run verify:stats` | Test T15: checks every DailyStat number against the raw clicks (read-only) |
| `npm run try:maxclicks` | Click-limit test against the running app (see below) |
| `npm run try:limit` | Daily link limit test against the running app (see below) |

CI (`.github/workflows/ci.yml`) runs lint, all tests, the seed + stats check and a production build on every pull request, with MongoDB and Redis as service containers.

## Folder structure

```
app/
  [code]/route.js    the redirect (hot path: Redis only)
  api/               route handlers (auth, links, analytics, keys, billing, cron, v1)
  dashboard/         overview, links, link details, API keys, billing
  docs/ pricing/     public API docs with "Try it" console, plans
  p/[code]/          password form; expired/, unsafe/, link-not-found/
components/          React components (charts, forms, QR designer, nav)
lib/                 business logic, one file per topic, e.g.
  env.js db.js redis.js        config and connections
  linkService.js               create/list links (dashboard and API share it)
  clicks.js stats.js           click queue, flush and DailyStat rollup
  rateLimit.js apiKey.js       Redis limits, API key auth + scopes
  urlRules.js safeBrowsing.js  destination checks (SSRF, shorteners, Cloudflare filter)
  openapi.js plans.js csv.js   API spec, Free/Pro plans, CSV export
models/              Mongoose models (see models/README.md)
scripts/             seed, stats check and load-style tests (plain Node)
tests/               Vitest tests (real MongoDB + Redis)
AGENTS.md            rules for AI coding tools used on this repo
```

## API

This is the contract every member builds against (PRD v1.6, section 9). Change it only after the team agrees.

- All endpoints are Route Handlers under `app/api`, except the redirect (`app/[code]/route.js`).
- **JWT** = the login cookie. **API key** = `Authorization: Bearer sk_…`. **—** = no login needed.
- Every error looks like `{ "error": { "code": "ALIAS_TAKEN", "message": "…" } }`.

| Method | Path | Auth | What it does | Day |
|---|---|---|---|---|
| GET | `/api/health` | — | MongoDB and Redis status, and whether the link safety check works (last lookup ok) | 1 |
| POST | `/api/auth/signup` | — | `{ email, password, name }` → `{ user }` (JWT set in cookie); this browser's guest links move to the new account | 2 |
| POST | `/api/auth/login` | — | `{ email, password }` → `{ user }` (JWT set in cookie); this browser's guest links move to the account | 2 |
| POST | `/api/auth/logout` | JWT | Clears the cookie | 2 |
| GET | `/api/auth/me` | JWT | Current user, plan, today's remaining link quota | 2 |
| POST | `/api/links` | JWT or guest | `{ longUrl, alias?, title?, expiresAt?, maxClicks?, password?, qrStyle?, forceNew? }` → link + `shortUrl`, or `{ duplicate: true, existing }` | 3–4, 8–10 |
| GET | `/api/links` | JWT | List own links; `?page`, `?limit`, `?search`, `?status` | 3 |
| GET | `/api/links/guest` | — | The last 5 links this browser made as a guest, with click counts (guest cookie, `lib/guestLinks.js`) | added |
| GET | `/api/links/:id` | JWT | One link with settings | 3 |
| PATCH | `/api/links/:id` | JWT | Edit destination, title, expiry, password, QR style, isActive; clears cache | 8–10 |
| DELETE | `/api/links/:id` | JWT | Soft delete; clears cache | 4 |
| GET | `/[code]` | — | Redirect (302), or send to `/p/[code]`, `/expired` or 404 | 5 |
| POST | `/api/r/[code]/unlock` | — | Check link password, then 302 to destination | 9 |
| POST | `/api/cron/flush-clicks` | `CRON_SECRET` | Process queued click events (every minute) | 6 |
| GET, PATCH | `/api/email/preferences` | JWT | Email alerts on or off: `{ firstClick, weekly }` | added |
| GET, POST | `/api/email/unsubscribe` | Signed link | "Stop these emails" link in every email; GET shows a button, POST turns them off | added |
| GET | `/api/links/:id/analytics` | JWT | `?range=7d\|30d\|90d` → totals (clicks, unique, refreshes), daily series, breakdowns | 7 |
| GET | `/api/analytics/overview` | JWT | Totals across all links, top links | 14 |
| GET | `/api/links/:id/qr` | JWT | `?size=128–1024&format=…` (`png`, `svg` or `jpg`) → the file with the saved QR style (PNG by default). TBD: how guests get their QR | 10 |
| POST | `/api/keys` | JWT | `{ name, scopes }` → full key (shown once) | 12 |
| GET | `/api/keys` | JWT | List keys (prefix, scopes, lastUsedAt) | 12 |
| DELETE | `/api/keys/:id` | JWT | Revoke key | 12 |
| POST | `/api/v1/links` | API key | Create link (scope `links:write`); same daily limit | 12 |
| GET | `/api/v1/links` | API key | List links (scope `links:read`) | 12 |
| GET | `/api/v1/links/:code/analytics` | API key | Analytics (scope `analytics:read`) | 12 |
| GET | `/api/v1/links/:code` | API key | One link (scope `links:read`) | added |
| GET | `/api/v1/openapi.json` | — | OpenAPI 3.1 spec of `/api/v1` | added |
| GET | `/api/links/:id/analytics/export` | JWT (Pro) | `?range=7|30|90` → CSV download | added |
| POST | `/api/billing/plan` | JWT | `{ plan: "free" | "pro" }`, test mode (no payment yet) | added |
| GET | `/api/guardian` | JWT | Link Guardian: risk summary, riskiest links, visitor reports (own links) | added |
| POST | `/api/guardian/scan` | JWT | Score all own links again (once a minute) | added |
| POST | `/api/report` | — | `{ link, reason, details? }` abuse report; 5 per hour per person | added |
| GET | `/api/links/:id/routing` | JWT | Smart routing setup + clicks per A/B variant | added |
| PUT | `/api/links/:id/routing` | JWT | `{ rules?, variants?, fallbackUrl?, activatesAt? }`; every URL validated and safety checked | added |
| GET | `/api/analytics/insights` | JWT | Trend, forecast, spikes, peak hour, insight cards | added |
| POST | `/api/visit` | — | A page of our own site was opened, used, is still open or was left → `{ known }` | added |
| GET | `/api/admin/overview` | Admin | Accounts, links, clicks and activity of the whole site | added |
| GET | `/api/admin/live` | Admin | Who is on the site now and what just happened; `?visit=` for one visitor's steps | added |
| GET | `/api/admin/traffic` | Admin | `?range=today\|7d\|30d` → visits, sources, countries, services | added |
| GET | `/api/audit` | JWT | Own activity log, `?before=` for older entries | added |

### Status codes

| Code | When |
|---|---|
| 200 / 201 | Success / created (200 with `duplicate: true` when the same URL already exists) |
| 302 | Redirect to the long URL |
| 400 | Validation error (`INVALID_URL`, `INVALID_ALIAS`, `RESERVED_ALIAS`, `INVALID_QR_IMAGE`) |
| 401 | Missing or invalid JWT or API key |
| 403 | API key missing a scope, or a Pro-only feature on Free (`PLAN_REQUIRED`). Someone else's link is a 404, not 403 |
| 404 | Link or code not found (also deleted links) |
| 409 | Email or alias already taken |
| 410 | Link expired (date or clicks), for API clients |
| 422 | URL flagged as unsafe |
| 429 | Rate limit or daily link limit reached |

## Public API: curl examples (CMT-46, PRD FR-12)

Other apps can create links and read analytics with an **API key**.

> Interactive version: open **`/docs`** in the running app. It lists every endpoint from the OpenAPI spec and has a **Try it** console that sends real requests with your key (the key stays in the browser tab). Import `/api/v1/openapi.json` into Postman or Insomnia to get a ready-made collection.

### 1. Get a key

1. Log in and open **Dashboard → API keys** (`/dashboard/api-keys`).
2. Give the key a name and pick what it may do:

   | Scope | Allows |
   |---|---|
   | `links:read` | `GET /api/v1/links` |
   | `links:write` | `POST /api/v1/links` |
   | `analytics:read` | `GET /api/v1/links/:code/analytics` |

3. Click **Create key** and copy it straight away. The full key
   (`sk_` + 32 characters) is shown **only once**. After that the page shows
   only its first 8 characters (`sk_Xq3vA…`), because we store just a hash.
   Lost it? Revoke it and create a new one. You can have up to 5 active keys.

Send the key in every request as `Authorization: Bearer sk_…`. In the examples,
set these first (Git Bash, macOS or Linux):

```bash
export BASE=http://localhost:3000        # or your Vercel URL
export KEY=sk_paste_your_key_here
```

### 2. Create a link (scope `links:write`)

```bash
curl -X POST "$BASE/api/v1/links" \
  -H "Authorization: Bearer $KEY" \
  -H "Content-Type: application/json" \
  -d '{ "longUrl": "https://example.com/geeta-fest-2026", "alias": "geeta-fest" }'
```

`alias`, `expiresAt` (ISO date) and `maxClicks` are optional. Answer `201`:

```json
{
  "link": {
    "id": "6735…",
    "code": "geeta-fest",
    "shortUrl": "http://localhost:3000/geeta-fest",
    "longUrl": "https://example.com/geeta-fest-2026",
    "isActive": true,
    "expiresAt": null,
    "maxClicks": null,
    "totalClicks": 0,
    "createdAt": "2026-11-17T10:00:00.000Z"
  }
}
```

API creates count toward the same **50 links a day** as the dashboard. Every
answer carries `X-RateLimit-Limit`, `X-RateLimit-Remaining` and
`X-RateLimit-Reset` (Unix time of the next midnight in India). Add `-i` to curl
to see them.

### 3. List your links (scope `links:read`)

```bash
curl "$BASE/api/v1/links?page=1&limit=20" \
  -H "Authorization: Bearer $KEY"
```

Answer `200`: `{ "links": [ … ], "page": 1, "limit": 20, "total": 42 }`, newest
first. `limit` can be 1 to 100.

### 4. Analytics of one link (scope `analytics:read`)

```bash
curl "$BASE/api/v1/links/geeta-fest/analytics?range=30" \
  -H "Authorization: Bearer $KEY"
```

`range` is `7`, `30` or `90` days (default `7`). Answer `200`: totals (clicks,
unique clicks, refreshes), a daily series with every day filled in (0 on days
without clicks) and breakdowns (country, device, browser, referrer).

### Errors

Errors use the same shape as the rest of the API:
`{ "error": { "code": "…", "message": "…" } }`.

| Status | When |
|---|---|
| 400 | Bad body or query (`INVALID_URL`, `INVALID_ALIAS`, `VALIDATION_ERROR`) |
| 401 | No key, unknown key or revoked key |
| 403 | The key doesn't have the scope this endpoint needs |
| 404 | No link with this code, or it belongs to someone else |
| 409 | `ALIAS_TAKEN` |
| 429 | `DAILY_LIMIT_REACHED`, or more than 60 requests a minute with one key. Wait for `Retry-After` seconds |

## Click limit test (CMT-30, PRD FR-08, T8)

A link with `maxClicks: 10` must let **exactly 10** people through, even when
20 open it at the same moment. The redirect counts clicks with Redis `INCR`,
which is atomic: parallel requests still get the numbers 1, 2, … 20 one by one,
and only numbers 1–10 reach the real URL.

Bots (WhatsApp previews, crawlers, `curl`) only **read** the count, so they never
use up a click. They are still sent to `/expired` once the limit is reached,
because anyone can fake a bot user-agent.

Run it with the app running (`npm run dev`), in a second terminal:

```
npm run try:maxclicks
```

Result on 13 Nov 2026 (local dev server, real MongoDB and Redis):

```
Link /maxclicks-0e1cef16 with maxClicks = 10
Sending 20 visitors + 5 bots at the same time to http://localhost:3000 ...

Visitors sent to the real URL : 10   (expected 10)
Visitors sent to /expired     : 10   (expected 10)
Bots sent to the real URL     : 1    (depends on timing: bots only check the count)
Bots sent to /expired         : 4
Click counter in Redis        : 20   (expected 20: one per visitor, bots not counted)
Bot after the limit           : expired   (expected expired)

PASS: the limit held under parallel clicks.
```

The same check runs in `npm test` (`tests/redirect.test.js`).

## Daily link limit test (CMT-42, PRD FR-11, T11)

A user can create **50 links a day**. If 60 creates arrive at the same moment,
**exactly 50** must succeed and the other 10 must get `429 DAILY_LIMIT_REACHED`.
The limit uses Redis `INCR` (`lib/rateLimit.js`), which is atomic, so parallel
requests can't slip past it. A create that fails validation (bad URL) must not
use up any of the 50.

The script signs up a fresh test user, sends 3 bad creates, then 60 creates at
once, and deletes the user, their links and the Redis counter at the end.
Run it with the app running (`npm run dev`), in a second terminal:

```
npm run try:limit
```

Result on 17 Nov 2026 (local dev server, real MongoDB and Redis):

```
Test user limit-64691870@comets-test.dev, daily limit = 50

3 creates with a bad URL : 400, 400, 400   (expected 400 each)
Counter after bad creates  : 0   (expected 0: nothing used up)

Sending 60 creates at the same time to http://localhost:3000 ...

201 Created               : 50   (expected 50)
429 DAILY_LIMIT_REACHED   : 10   (expected 10)
429s have rate-limit headers : NO
   429 DAILY_LIMIT_REACHED  limit=50 remaining=0 retry-after=8651
   429 DAILY_LIMIT_REACHED  limit=50 remaining=0 retry-after=8651
   429 DAILY_LIMIT_REACHED  limit=null remaining=null retry-after=null
   (… 7 more without headers)
Links saved in MongoDB    : 50   (expected 50)
Redis counter             : 50   (expected 50)

FAIL: see the numbers above.
```

The limit holds (T11 passes: 50 created, 10 refused). The FAIL was only the
headers on 429s from the MongoDB quota check. **Fixed since:** both 429 paths
now send `X-RateLimit-*` and `Retry-After` (`dailyLimitResponse` in
`lib/linkService.js`).

## How we work

1. Pull the latest `develop` branch.
2. Create your own branch: `git checkout -b <your-name>/<feature>` (e.g. `tripti/day-2-login`).
3. Commit small steps with clear messages and push every day.
4. Open a pull request into `develop`. Another member reviews it.
5. When `develop` works, the Team Lead merges `develop` into `main`. `main` is the live site (Vercel).

## Decisions so far

- Short codes and aliases are **case-insensitive** (`/Geeta-Fest` = `/geeta-fest`).
- Redirects use **302**, so every visit reaches the server and can be counted.
- Analytics days use **IST** (Asia/Kolkata).
- Cache Components is on (Next.js 16 default), so route handlers that must run on every request call `await connection()` instead of using `export const dynamic`.
- Someone else's link answers **404**, not 403, so codes can't be probed.
- Deleting a link is a **soft delete** (`isDeleted`), so analytics history is kept and the code (unique index) is never reused.
- The raw IP is never stored; unique visitors use a salted daily hash.
- `/api/v1` creates skip the duplicate-URL prompt (an app wants a link, not a question); dashboard creates keep it.
- Plans (`lib/plans.js`): Free = 50 links/day, 5 keys, 60 API calls/min, 10,000 tracked clicks/month; Pro (₹299/month, free during the launch offer) = 100 links/day, 25 keys, 600 calls/min, 10 custom domains, 2 lakh tracked clicks/month, CSV export; Business (₹999/month, free during the launch offer) = 500 links/day, 100 keys, 2,000 calls/min, 25 custom domains, 10 lakh tracked clicks/month, CSV export. After the monthly tracked clicks, links still redirect but their clicks are not saved until next month (`lib/clicks.js`).
