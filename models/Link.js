import mongoose, { Schema } from "mongoose";

// One document per short link (PRD v1.5, section 8.2).
const linkSchema = new Schema(
  {
    // Owner of the link. null means a guest created it (not logged in).
    userId: { type: Schema.Types.ObjectId, ref: "User", default: null },

    // Guest links only: SHA-256 of the secret in the browser that made the link
    // (lib/guestLinks.js). Removed when the link moves to an account.
    guestKey: { type: String, select: false },

    // The short code or custom alias. `unique: true` creates the { code: 1 } unique index,
    // so saving a second link with the same code fails with error E11000.
    code: { type: String, required: true, unique: true, lowercase: true, trim: true },

    isCustomAlias: { type: Boolean, required: true, default: false },

    // The owner's custom domain this link is shared on, e.g. "go.brand.com"
    // (models/Domain.js). null = the main site. Codes stay unique across ALL
    // domains, so /fest is one link whichever host it is opened on; on a
    // custom host only links of that domain's owner open (app/[code]/route.js).
    domain: { type: String, lowercase: true, trim: true, default: null },

    // The API routes validate the URL with Zod first; this is a second safety net.
    longUrl: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2048,
      match: [/^https?:\/\//i, "longUrl must start with http:// or https://"],
    },

    title: { type: String, trim: true },

    // Tags to organise "My links", e.g. ["fest", "instagram-ads"]. The routes
    // check the format with Zod (tagsSchema in lib/validators.js). Old links
    // without this field just read as [] (Mongoose's default for arrays).
    tags: {
      type: [{ type: String, lowercase: true, trim: true, maxlength: 30 }],
      validate: [(tags) => tags.length <= 10, "A link can have at most 10 tags"],
    },

    // Where the link was made. No default: the route that creates it must say.
    createdVia: { type: String, required: true, enum: ["guest", "dashboard", "api"] },

    // Set only when the link was created through the public API.
    apiKeyId: { type: Schema.Types.ObjectId, ref: "ApiKey", default: null },

    // Optional expiry rules: by date, or after a number of clicks.
    expiresAt: { type: Date, default: null },
    maxClicks: { type: Number, min: 1, default: null },

    // bcrypt hash for password-protected links. Hidden from queries by default.
    passwordHash: { type: String, select: false },

    // Custom QR code colours and logo (CMT-38). The logo image itself is in the
    // QrLogo collection (team decision); logoUrl is the route that serves it.
    qrStyle: {
      fgColor: { type: String },
      bgColor: { type: String },
      logoUrl: { type: String },
    },

    isActive: { type: Boolean, required: true, default: true }, // owner can disable it
    isDeleted: { type: Boolean, required: true, default: false }, // soft delete

    // Result of the Safe Browsing check. PRD lists no default; new links start "unchecked".
    safetyStatus: {
      type: String,
      required: true,
      enum: ["safe", "unsafe", "unchecked"],
      default: "unchecked",
    },
    safetyCheckedAt: { type: Date },
    // Link Guardian (lib/riskScore.js): risk of the destination, 0-100, with
    // readable reasons. A warning for the owner; it never blocks a link.
    risk: {
      score: { type: Number, min: 0, max: 100 },
      level: { type: String, enum: ["low", "medium", "high"] },
      reasons: [{ _id: false, code: String, text: String }],
      checkedAt: { type: Date },
    },
    // Abuse reports from visitors (POST /api/report). The owner sees them in Link Guardian.
    reportCount: { type: Number, default: 0 },

    // Last broken-link check (POST /api/links/[id]/check, lib/linkCheck.js).
    // Empty until the owner checks the link for the first time.
    health: {
      ok: { type: Boolean },
      status: { type: Number }, // HTTP status, null = no answer
      finalUrl: { type: String },
      redirects: { type: Number },
      error: { type: String }, // only when there was no answer
      checkedAt: { type: Date },
    },

    // Smart routing (lib/routing.js): device / OS / country rules, an A/B
    // split, a start time and a fallback URL. Empty = the link works as before.
    routing: {
      rules: [{ _id: false, type: { type: String, enum: ["device", "os", "country"] }, values: [String], url: String }],
      variants: [{ _id: false, url: String, weight: Number }],
      fallbackUrl: { type: String, default: null },
      activatesAt: { type: Date, default: null },
    },

    // Incremented by the click flush (bots and refreshes are not counted).
    totalClicks: { type: Number, required: true, default: 0 },
    lastClickedAt: { type: Date },
    // Set when the first click is saved, removed once the owner got the email
    // about it (lib/emailAlerts.js). Most links don't have it.
    firstClickAlertAt: { type: Date },
  },
  { timestamps: true }, // adds createdAt and updatedAt
);

// "My links" on the dashboard, newest first.
linkSchema.index({ userId: 1, createdAt: -1 });
// Check if this user already shortened the same long URL.
linkSchema.index({ userId: 1, longUrl: 1 });
// Lets the re-check job find links by safety status quickly.
linkSchema.index({ safetyStatus: 1 });
// Link Guardian lists a user's riskiest links first.
linkSchema.index({ userId: 1, "risk.score": -1 });
// "My links" filtered by one tag (a multikey index: one entry per tag).
linkSchema.index({ userId: 1, tags: 1 });
// One browser's guest links, newest first. Partial: only links that have a guestKey.
linkSchema.index({ guestKey: 1, createdAt: -1 }, { partialFilterExpression: { guestKey: { $exists: true } } });
// The email job looks for links with a first click to report (sparse: only those).
linkSchema.index({ firstClickAlertAt: 1 }, { sparse: true });

// Reuse the model if it already exists, so Next.js hot reload
// does not throw OverwriteModelError. (We use `mongoose.models` instead of a
// named `models` import because plain Node, used by scripts/, cannot see that
// named export from the CommonJS mongoose package.)
export const LinkModel = mongoose.models.Link || mongoose.model("Link", linkSchema);
