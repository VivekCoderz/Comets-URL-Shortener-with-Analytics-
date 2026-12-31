# CometURL roadmap

What is already built, what is next, and what we chose **not** to build yet, with the reason for each.

## Built (including Dec 2026 startup fixes)

| Feature | Where | Notes |
|---|---|---|
| Link Guardian | `lib/riskScore.js`, `lib/guardian.js`, `/dashboard/guardian` | 0–100 score from the URL text only. Warns, never blocks. |
| Cloudflare malware/phishing check | `lib/safeBrowsing.js`, `lib/safetyRecheck.js` | Replaced Google Safe Browsing (non-commercial) with Cloudflare `1.1.1.2` DNS filter. Re-checks links clicked in the last 30 days. |
| Abuse reports | `POST /api/report`, `/report`, `models/AbuseReport.js` | 5 per hour per hashed IP, one per person per link. |
| Custom domains + per-domain aliases | `lib/domains.js`, `lib/vercelDomains.js`, `models/Link.js`, `scripts/migrate-domain-index.js` | Compound unique index `{ domain: 1, code: 1 }` and host-scoped Redis cache keys so custom domains never collide with free aliases. Run `migrate-domain-index.js --apply` once in production. |
| Bulk shortening | `lib/bulk.js`, `/api/links/bulk`, `/bulk-url-shortener` | Up to 100 links per request, reuses `createLink()` per row. |
| Print-ready QR templates | `lib/qrTemplates.js`, `lib/printPdf.js` | Menu, Google review, Instagram and visiting card templates in English & Hindi. |
| Smart routing | `lib/routing.js`, `PUT /api/links/:id/routing` | Device/OS/country rules, A/B split, start time, fallback URL. |
| Smart insights | `lib/insights.js`, `GET /api/analytics/insights` | Trend, forecast (with range), spikes, peak hour. Pure, tested maths. |
| Multi-batch click flush | `app/api/cron/flush-clicks/route.js` | Drains up to 5 batches (2,500 clicks/min) per cron run within a 15s time budget. |
| Razorpay billing scaffold | `lib/razorpay.js`, `/api/billing/razorpay/*`, `models/User.js` | Pure Node HMAC-SHA256 webhook verification + subscribe API + annual pricing constants ("2 months free"). Off (`503`) until `RAZORPAY_*` env vars are set. |
| Optional Resend email adapter | `lib/mailer.js`, `lib/emailAlerts.js` | Falls back to Gmail SMTP (240/day); switches to Resend automatically when `RESEND_API_KEY` + `RESEND_FROM_EMAIL` are set. |
| Activity log | `lib/audit.js`, `/dashboard/activity` | 90-day TTL. No raw IPs, passwords or keys. |
| UTM builder, Ctrl+K palette | `lib/utm.js`, `components/CommandPalette.jsx` | Browser only. |

## Next (needs keys / launch validation / team decision)

1. **Go live with Razorpay billing** — complete KYC, create monthly & annual plans, set `RAZORPAY_*` env vars, flip `OFFER.checkoutLive = true` in `lib/plans.js`.
2. **Branded main domain + Vercel Pro** — replace `cometurl.vercel.app` with an owned `.in` / `.co` domain and upgrade Vercel before charging users.
3. **Run DB index migration** — run `node --env-file=.env.local scripts/migrate-domain-index.js` (dry run first), then `--apply` to swap `code_1` for `{ domain: 1, code: 1 }`.
4. **Real customer proof** — add verified customer quotes to `lib/testimonials.js` (never fabricate quotes).
5. **AI Copilot** ("Which link did best on Instagram last week?") — needs approval for `@anthropic-ai/sdk`, `ANTHROPIC_API_KEY`, and per-user daily limits.
6. **Webhooks** (`link.created`, `link.flagged`…) — needs careful DNS-level SSRF protection at delivery time.

## Deliberately not now

| Idea | Why not (yet) |
|---|---|
| Kafka / ClickHouse for clicks | The Redis queue + multi-batch flush + daily rollups handle our traffic with room to spare. Revisit above millions of clicks per day. |
| Kubernetes, microservices | Vercel serverless scales the redirect automatically. One Next.js app is easier to run and maintain. |
| PostgreSQL / GraphQL | MongoDB fits the document-shaped links and rollups. The REST API + OpenAPI spec already serves integrations. |
| Organisations / roles | Wait until paying agencies ask for multi-seat workspaces. |
| ML phishing model | Needs labelled data we don't have. Rule-based Link Guardian + Cloudflare DNS filter is transparent and honest. |

