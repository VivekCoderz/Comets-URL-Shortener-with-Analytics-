import { createHmac, timingSafeEqual } from "node:crypto";
import { getEnv } from "@/lib/env";
import { siteUrl } from "@/lib/site";

// Which emails a person gets (User.emailPrefs), and the "stop" link at the
// bottom of every email. Both kinds are on until the person turns them off.
//
// The stop link has to work without logging in, so it carries a signature
// (HMAC of the user id) instead: nobody can turn off someone else's emails by
// guessing an id.

export const EMAIL_KINDS = ["firstClick", "weekly"];

export function emailPrefs(user) {
  return {
    firstClick: user.emailPrefs?.firstClick !== false,
    weekly: user.emailPrefs?.weekly !== false,
  };
}

function signature(userId) {
  return createHmac("sha256", getEnv().JWT_SECRET).update(`email-unsubscribe:${userId}`).digest("base64url");
}

export function unsubscribeUrl(userId, kind) {
  const query = new URLSearchParams({ u: String(userId), k: kind, t: signature(userId) });
  return `${siteUrl()}/api/email/unsubscribe?${query}`;
}

export function validUnsubscribe(userId, token) {
  const expected = Buffer.from(signature(userId));
  const sent = Buffer.from(token);
  return sent.length === expected.length && timingSafeEqual(sent, expected);
}
