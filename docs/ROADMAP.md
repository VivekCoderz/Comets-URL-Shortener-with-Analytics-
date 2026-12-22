# CometURL roadmap

What the "link intelligence" work added, what is next, and what we chose **not** to build yet, with the reason for each.

## Added in this round

| Feature | Where | Notes |
|---|---|---|
| Link Guardian | `lib/riskScore.js`, `lib/guardian.js`, `/dashboard/guardian` | 0–100 score from the URL text only. Warns, never blocks. |
| Abuse reports | `POST /api/report`, `/report`, `models/AbuseReport.js` | 5 per hour per hashed IP, one per person per link. |
| Smart routing | `lib/routing.js`, `PUT /api/links/:id/routing` | Device/OS/country rules, A/B split, start time, fallback URL. |
| Smart insights | `lib/insights.js`, `GET /api/analytics/insights` | Trend, forecast (with range), spikes, peak hour. Pure, tested maths. |
| Activity log | `lib/audit.js`, `/dashboard/activity` | 90-day TTL. No raw IPs, passwords or keys. |
| UTM builder, Ctrl+K palette | `lib/utm.js`, `components/CommandPalette.jsx` | Browser only. |

## Next (needs a team decision first)

1. **AI Copilot** ("Which link did best on Instagram last week?").
   - **Design:** a Claude tool-use loop over the same user-scoped functions the dashboard uses (`userInsights`, link analytics). The model only gets numbers the user may see anyway.
   - **Needs before building:**
     - Approval to add the official `@anthropic-ai/sdk` package (AGENTS.md: ask before new packages).
     - An `ANTHROPIC_API_KEY` in Vercel (optional; the feature hides itself without one).
     - A per-user daily limit, because every question costs money.
2. **Webhooks** (`link.created`, `link.flagged`…).
   - **Design:** HMAC-SHA256 signed POSTs, retries with backoff from the existing cron.
   - **Why it waits:** delivering to user-supplied URLs needs a careful SSRF guard (DNS resolution checked against private ranges at send time, not only at save time). It deserves its own review.
3. **Bulk CSV import.**
   - **Design:** reuse `createLink()` per row so every rule (quota, Safe Browsing, aliases) stays in one place.
   - **Why it waits:** we must first decide how a partially failed file is reported, and how it counts against the daily limit.
4. **Guardian score for routing URLs.** Today only the main URL is scored. Rule, variant and fallback URLs are already Safe Browsing checked on save.

## Deliberately not now

| Idea | Why not (yet) |
|---|---|
| Kafka / ClickHouse for clicks | The Redis queue + batch flush + daily rollups handle our traffic with room to spare. Adding them costs money and moving parts with no user benefit at this size. Revisit above ~millions of clicks per day. |
| Kubernetes, microservices | Vercel serverless scales the redirect automatically. One Next.js app is easier for a 4-person team to run and explain. |
| PostgreSQL / GraphQL | MongoDB fits the document-shaped links and rollups. The REST API + OpenAPI spec already serves integrations. |
| Custom domains | Needs DNS verification and per-domain TLS (Vercel domains API). Large enough for its own project. |
| Real payments | `/api/billing/plan` is a test-mode switch. Real billing must be confirmed by a signed server webhook from the provider, never by the browser. |
| Organisations / roles | Every query is scoped by `userId` today. Teams would need a membership model and a review of every route's ownership check. |
| ML phishing model | Needs labelled data we don't have. The explainable rule-based score plus Cloudflare's malware and phishing filter is honest about what it knows. |
