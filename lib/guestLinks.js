import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { connectDB } from "@/lib/db";
import { deleteLinkCache } from "@/lib/linkCache";
import { shortUrlFor } from "@/lib/links";
import { ClickModel } from "@/models/Click";
import { DailyStatModel } from "@/models/DailyStat";
import { LinkModel } from "@/models/Link";

// Links made without an account, and how they reach the account later.
//
// 1. A guest's first link gives their browser a random secret in an httpOnly
//    cookie. The link stores only the SHA-256 hash of it (Link.guestKey).
// 2. The home page lists the links whose guestKey matches the cookie, with
//    their click count (GET /api/links/guest).
// 3. When that browser signs up or logs in, the same links move to that account.
//
// Short codes are public, so knowing a code must never be enough to see its
// clicks or take the link. Only the secret in the cookie proves who made it.

export const GUEST_COOKIE = "guest";
export const GUEST_LINKS_SHOWN = 5;
const GUEST_COOKIE_DAYS = 180; // starts again with every new guest link

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/; // 32 random bytes as base64url

const hashToken = (token) => createHash("sha256").update(token).digest("hex");

// The secret in this browser's cookie, or null when missing or malformed.
async function readGuestToken() {
  const token = (await cookies()).get(GUEST_COOKIE)?.value;
  return token && TOKEN_PATTERN.test(token) ? token : null;
}

// For a guest who is creating a link: { token, guestKey }. Uses the browser's
// secret, or makes a new one. Save it with setGuestCookie() once the link exists.
export async function getOrMakeGuest() {
  const token = (await readGuestToken()) ?? randomBytes(32).toString("base64url");
  return { token, guestKey: hashToken(token) };
}

export async function setGuestCookie(token) {
  (await cookies()).set(GUEST_COOKIE, token, {
    httpOnly: true, // browser JavaScript can't read it
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax", // still sent when Google sends the browser back to us
    path: "/",
    maxAge: GUEST_COOKIE_DAYS * 24 * 60 * 60, // seconds
  });
}

// The newest links this browser made as a guest. [] without the cookie.
export async function listGuestLinks() {
  const token = await readGuestToken();
  if (!token) return [];

  await connectDB();
  const links = await LinkModel.find({ guestKey: hashToken(token), userId: null, isDeleted: false })
    .sort({ createdAt: -1 })
    .limit(GUEST_LINKS_SHOWN)
    .lean();
  // Only what the home page shows. Countries, devices and the rest need an account.
  return links.map((link) => ({
    code: link.code,
    shortUrl: shortUrlFor(link.code, link.domain),
    longUrl: link.longUrl,
    totalClicks: link.totalClicks ?? 0,
    createdAt: link.createdAt,
  }));
}

// Moves this browser's guest links, with their click history, to an account that
// was just signed up for or logged in to.
// Returns how many moved. Never throws: a problem here must not break the
// sign-up or login. If it fails before the links move, they stay guest links.
export async function claimGuestLinks(userId) {
  try {
    const token = await readGuestToken();
    if (!token) return 0;

    await connectDB();
    const mine = { guestKey: hashToken(token), userId: null };
    const links = await LinkModel.find({ ...mine, isDeleted: false }).select("code").lean();
    if (links.length > 0) {
      const ids = links.map((link) => link._id);
      // `mine` is checked again here, so a link can only ever be claimed once.
      await LinkModel.updateMany({ _id: { $in: ids }, ...mine }, { $set: { userId }, $unset: { guestKey: 1 } });
      // Read back what this account really got before touching the history.
      const owned = { linkId: { $in: await LinkModel.distinct("_id", { _id: { $in: ids }, userId }) } };
      // The dashboard reads both of these by userId.
      await Promise.all([
        DailyStatModel.updateMany({ ...owned, userId: null }, { $set: { userId } }),
        ClickModel.updateMany({ ...owned, userId: null }, { $set: { userId } }),
        // The redirect's cached copy holds the owner too. If Redis is down the
        // link still works; the copy expires by itself within a day.
        ...links.map(({ code }) =>
          deleteLinkCache(code).catch((error) => console.warn(`[redis] del link:${code} failed: ${error?.message ?? error}`)),
        ),
      ]);
    }
    (await cookies()).delete(GUEST_COOKIE);
    return links.length;
  } catch (error) {
    console.error("[guest] could not move guest links to the account", error);
    return 0;
  }
}
