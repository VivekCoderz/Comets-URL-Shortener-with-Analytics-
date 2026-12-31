import mongoose, { Schema } from "mongoose";

// One document per registered person (PRD v1.5, section 8.1).
const userSchema = new Schema(
  {
    // `unique: true` creates the { email: 1 } unique index.
    // lowercase + trim mean "Ali@Mail.com " and "ali@mail.com" are the same account.
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },

    // bcrypt hash, never the plain password.
    // `select: false` keeps it out of every query result unless we ask for it
    // with `.select("+passwordHash")` (only the login route should do that).
    // Not required: people who only use "Continue with Google" have no password.
    passwordHash: { type: String, select: false },

    // Google account id ("sub" in Google's ID token), set by Continue with Google.
    // sparse: many accounts have none, and they don't clash in the unique index.
    googleId: { type: String, unique: true, sparse: true },

    // Goes up by one to sign the account out everywhere: every login cookie
    // carries the version it was made with (lib/auth.js), and an older one
    // stops working. Used when a Google sign-in takes over an account.
    sessionVersion: { type: Number, required: true, default: 0 },

    name: { type: String, trim: true },

    // The ids of PLANS in lib/plans.js.
    plan: { type: String, required: true, enum: ["free", "pro", "business"], default: "free" },

    // Free users get 20 links per day (PLANS.free.dailyLinks in lib/plans.js).
    dailyLinkLimit: { type: Number, required: true, default: 20 },

    // Denormalised counters so the dashboard does not have to count links/clicks.
    stats: {
      totalLinks: { type: Number, default: 0 },
      totalClicks: { type: Number, default: 0 }, // updated by the click flush
    },

    lastLoginAt: { type: Date },

    // PRD lists no default; a new account starts as "active".
    status: { type: String, required: true, enum: ["active", "blocked"], default: "active" },

    // Which of our emails this person wants (lib/emailPrefs.js). Accounts made
    // before this existed have no value; that counts as "on".
    emailPrefs: {
      firstClick: { type: Boolean, default: true },
      weekly: { type: Boolean, default: true },
    },
    // What we sent last, so nothing is sent twice (lib/emailAlerts.js).
    emailLog: {
      firstClickAt: { type: Date },
      weeklyFor: { type: String }, // the Monday that report's week began on
    },

    // Subscription / billing fields (lib/razorpay.js). All optional so existing
    // accounts stay valid; null planExpiresAt means no expiry (free or grandfathered).
    planExpiresAt: { type: Date, default: null },
    billingCycle: { type: String, enum: ["monthly", "annual", null], default: null },
    razorpayCustomerId: { type: String, default: null },
    razorpaySubscriptionId: { type: String, default: null, index: true, sparse: true },
  },
  { timestamps: true }, // adds createdAt and updatedAt
);

// Reuse the model if it already exists, so Next.js hot reload
// does not throw OverwriteModelError. (We use `mongoose.models` instead of a
// named `models` import because plain Node, used by scripts/, cannot see that
// named export from the CommonJS mongoose package.)
export const UserModel = mongoose.models.User || mongoose.model("User", userSchema);
