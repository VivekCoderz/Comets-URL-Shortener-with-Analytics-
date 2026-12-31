import { createHash, timingSafeEqual } from "node:crypto";
import { BATCH_SIZE, flushClicks } from "@/lib/clicks";
import { sendDueEmails } from "@/lib/emailAlerts";
import { enrichClick } from "@/lib/enrich";
import { getEnv } from "@/lib/env";
import { apiError } from "@/lib/errors";
import { recheckLinks } from "@/lib/safetyRecheck";

// Drain up to 5 batches (2,500 events/min) per cron run within a time budget,
// so viral traffic spikes don't leave clicks stuck in Redis.
const MAX_BATCHES = 5;
const FLUSH_TIME_BUDGET_MS = 15_000;

// POST /api/cron/flush-clicks  (board task CMT-23, PRD section 4.2)
//
// Vercel functions don't run all the time, so a scheduler (cron-job.org or
// Upstash QStash, team decision) calls this route every minute. Each call
// drains waiting click events from the Redis queue into MongoDB, using
// Tripti's flushClicks() (lib/clicks.js, CMT-22).
//
// The scheduler must send:  Authorization: Bearer <CRON_SECRET>
// Without the right secret anyone could trigger flushes, so we answer 401.

// Turns one raw event from the redirect (CMT-25: ip, ua, referrer, time) into
// the Click fields: device, browser, os, referrer domain, isBot, visitorHash
// and isRefresh, using Imran's enrichClick() (lib/enrich.js, CMT-24).
// flushClicks() calls this once per event, oldest first.
function enrich(event) {
  return enrichClick({
    linkId: event.linkId,
    ip: event.ip,
    userAgent: event.ua,
    referrer: event.referrer,
    date: new Date(event.time),
  });
}

// Compares two strings in constant time, so an attacker can't guess the
// secret letter by letter from how long the comparison takes. Hashing first
// makes both sides the same length, which timingSafeEqual needs.
function sameSecret(a, b) {
  const hash = (value) => createHash("sha256").update(value).digest();
  return timingSafeEqual(hash(a), hash(b));
}

async function drainClicks() {
  const startedAt = Date.now();
  const total = { moved: 0, saved: 0, duplicates: 0, batches: 0 };
  let capped = 0;

  for (let i = 0; i < MAX_BATCHES; i++) {
    const batch = await flushClicks({ enrich });
    if (batch.skipped) {
      if (total.batches === 0) return batch;
      break;
    }
    total.batches += 1;
    total.moved += batch.moved ?? 0;
    total.saved += batch.saved ?? 0;
    total.duplicates += batch.duplicates ?? 0;
    capped += batch.capped ?? 0;

    if ((batch.moved ?? 0) < BATCH_SIZE) break;
    if (Date.now() - startedAt >= FLUSH_TIME_BUDGET_MS) break;
  }

  if (capped > 0) total.capped = capped;
  return total;
}

export async function POST(request) {
  const secret = getEnv().CRON_SECRET;
  if (!secret) {
    return apiError("NOT_CONFIGURED", "CRON_SECRET is not set on the server", 503);
  }

  const header = request.headers.get("authorization") ?? "";
  const sent = header.startsWith("Bearer ") ? header.slice("Bearer ".length) : "";
  if (!sent || !sameSecret(sent, secret)) {
    return apiError("UNAUTHORIZED", "Missing or wrong cron secret", 401);
  }

  const result = await drainClicks();

  // Same scheduler, second job: re-check unchecked and old links with Safe
  // Browsing (PRD FR-13). A failure here must not hide the flush result.
  try {
    result.safety = await recheckLinks();
  } catch (error) {
    console.warn(`[safety] re-check failed: ${error?.message ?? error}`);
  }

  // Third job: "first click" emails and the weekly report. Does nothing until
  // the email keys are set (lib/mailer.js).
  try {
    const emails = await sendDueEmails();
    if (emails) result.emails = emails;
  } catch (error) {
    console.warn(`[email] job failed: ${error?.message ?? error}`);
  }

  // One log line per run, so failures and batch sizes show up in Vercel logs (PRD section 6).
  console.info(`[flush-clicks] ${JSON.stringify(result)}`);
  return Response.json(result);
}
