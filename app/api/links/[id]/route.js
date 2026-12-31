import { audit } from "@/lib/audit";
import mongoose from "mongoose";
import { getCurrentUser, hashPassword } from "@/lib/auth";
import { apiError, readJson } from "@/lib/errors";
import { deleteLinkCache } from "@/lib/linkCache";
import { publicLink } from "@/lib/links";
import { getHitsForLinks, getStatus } from "@/lib/linkStatus";
import { riskFields } from "@/lib/riskScore";
import { checkUrlSafety, UNSAFE_URL_MESSAGE } from "@/lib/safeBrowsing";
import { editLinkSchema, firstIssue } from "@/lib/validators";
import { DomainModel } from "@/models/Domain";
import { LinkModel } from "@/models/Link";

// Board task CMT-15: edit and delete a link, but only your own.
//
// Ownership rule: we always search with BOTH the link id AND the logged-in
// user's id. If the link belongs to someone else, the search finds nothing and
// we answer 404 "Link not found" — not 403. A 403 would tell an attacker
// "this link exists, it just isn't yours".

// Finds a link that belongs to `user` and is not deleted, or returns null.
async function findOwnLink(id, user) {
  // A bad id (e.g. "abc") can't match anything, so treat it as not found
  // instead of letting MongoDB throw a CastError.
  if (!mongoose.isValidObjectId(id)) return null;
  // +passwordHash so publicLink() can send hasPassword, and so PATCH can
  // tell whether a password is set (the hash is hidden by default).
  return LinkModel.findOne({ _id: id, userId: user._id, isDeleted: false }).select("+passwordHash");
}

// GET /api/links/[id]  →  200 { link }   one link with its settings (PRD section 9)
export async function GET(_request, { params }) {
  const user = await getCurrentUser(); // also connects to MongoDB
  if (!user) return apiError("UNAUTHORIZED", "Please log in", 401);

  const { id } = await params;
  const link = await findOwnLink(id, user);
  if (!link) return apiError("NOT_FOUND", "Link not found", 404);

  const hits = await getHitsForLinks([link]);
  return Response.json({
    link: { ...publicLink(link), status: getStatus(link, hits.get(link.code) ?? 0) },
  });
}

// PATCH /api/links/[id]  { longUrl?, title?, isActive?, expiresAt?, maxClicks?, password?, tags? }  →  200 { link }
// isActive: false pauses the link (visitors get the expired page), true resumes it.
// tags: the full new list, e.g. ["fest", "ads"] (lower-cased, de-duplicated, max 10).
// expiresAt / maxClicks: null removes the limit (CMT-32). Moving the expiry date
// into the future, or raising the click limit, makes an expired link work again.
// The click counter in Redis (link:hits:{code}) is NOT reset when maxClicks changes.
// password (CMT-44): a new password (6–128 characters) sets or replaces it,
// null removes it, so the link opens directly again.
// longUrl (CMT-52): a new destination is checked with Safe Browsing → 422 if flagged.
// domain: one of your active custom domains, or null for the main site
// → 400 DOMAIN_NOT_READY otherwise. The code stays the same on every domain.
export async function PATCH(request, { params }) {
  const user = await getCurrentUser(); // also connects to MongoDB
  if (!user) return apiError("UNAUTHORIZED", "Please log in", 401);

  const parsed = editLinkSchema.safeParse(await readJson(request));
  if (!parsed.success) return apiError("VALIDATION_ERROR", firstIssue(parsed.error), 400);

  const { id } = await params; // in Next.js 16, params is a Promise
  const link = await findOwnLink(id, user);
  if (!link) return apiError("NOT_FOUND", "Link not found", 404);

  // Only change the fields that were sent. Zod already removed any other
  // fields (like `code` or `userId`), so nobody can change those.
  const { password, ...fields } = parsed.data;

  // Same rule as a new link (lib/linkService.js): only your own working domain.
  if (fields.domain) {
    const owned = await DomainModel.exists({ userId: user._id, hostname: fields.domain, status: "active" });
    if (!owned) {
      return apiError("DOMAIN_NOT_READY", "Pick one of your custom domains that is set up (Domains page).", 400);
    }
  }

  // A new destination gets the same Safe Browsing check as a new link
  // (CMT-52, PRD FR-13). Checked before anything changes, so a flagged
  // URL leaves the link exactly as it was.
  if (fields.longUrl !== undefined) {
    const safetyStatus = await checkUrlSafety(fields.longUrl);
    if (safetyStatus === "unsafe") return apiError("UNSAFE_URL", UNSAFE_URL_MESSAGE, 422);
    link.safetyStatus = safetyStatus;
    link.safetyCheckedAt = safetyStatus === "unchecked" ? null : new Date();
    link.risk = riskFields(fields.longUrl, safetyStatus);
    // The last broken-link check was for the OLD destination, so forget it:
    // otherwise Link Guardian would show "Broken" next to the new URL.
    // Setting it to undefined makes Mongoose remove the field.
    link.health = undefined;
  }
  const previousDomain = link.domain ?? null;
  for (const [field, value] of Object.entries(fields)) {
    if (value !== undefined) link[field] = value;
  }

  // We only ever store the bcrypt hash, never the password itself.
  // Setting the field to undefined makes Mongoose remove it from the document.
  if (password === null) link.passwordHash = undefined;
  else if (password !== undefined) link.passwordHash = await hashPassword(password);
  try {
    await link.save();
  } catch (error) {
    if (error?.code === 11000 && (error.keyPattern?.code || error.keyPattern?.domain)) {
      return apiError("ALIAS_TAKEN", "This alias is already used on the target domain.", 409);
    }
    throw error;
  }
  // Field names only: never the password or its hash.
  await audit(user._id, "link.updated", { code: link.code, fields: Object.keys(parsed.data).filter((k) => parsed.data[k] !== undefined) }, request);

  // Remove the old cached copy so the redirect uses the new destination, the
  // new active/disabled state, or the new expiry date / click limit (CMT-32) on
  // the very next click (PRD FR-05, T6). Same for a password that was set or
  // removed: the cached copy holds hasPassword (CMT-44).
  const domainsToClear = new Set([null, previousDomain, link.domain ?? null]);
  await Promise.all([...domainsToClear].map((d) => deleteLinkCache(link.code, d)));
  return Response.json({ link: publicLink(link) });
}

// DELETE /api/links/[id]  →  200 { ok: true }
// Soft delete: the document stays, with isDeleted = true. The code is never
// reused, so an old printed QR code can never open someone else's page (PRD 7.10).
export async function DELETE(request, { params }) {
  const user = await getCurrentUser();
  if (!user) return apiError("UNAUTHORIZED", "Please log in", 401);

  const { id } = await params;
  const link = await findOwnLink(id, user);
  if (!link) return apiError("NOT_FOUND", "Link not found", 404);

  link.isDeleted = true;
  await link.save();
  await audit(user._id, "link.deleted", { code: link.code }, request);

  // Remove the cached copy so a deleted link stops redirecting right away.
  const domainsToClear = new Set([null, link.domain ?? null]);
  await Promise.all([...domainsToClear].map((d) => deleteLinkCache(link.code, d)));
  return Response.json({ ok: true });
}
