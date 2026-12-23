import mongoose, { Schema } from "mongoose";

// Who is on our own website right now, and the visit they are in
// (lib/siteVisits.js). One document per visitor, updated every few seconds
// while a page is open, and deleted an hour after they leave.
// Never stores a raw IP or the full user-agent: `visitorHash` is the same
// daily salted hash as for clicks (lib/enrich.js), so nobody can be followed
// from one day to the next unless they are logged in.
const siteVisitorSchema = new Schema({
  // visitorHash + ":" + user id (or "guest"). Unique, so two requests at the
  // same moment can't create the same visitor twice.
  key: { type: String, required: true, unique: true },
  visitId: { type: String, required: true }, // new after 30 minutes away
  visitorHash: { type: String, required: true },
  userId: { type: Schema.Types.ObjectId, ref: "User", default: null }, // null = not logged in
  team: { type: Boolean, default: false }, // an admin of ours: shown, but not counted

  path: { type: String, required: true }, // cleaned page address (lib/siteVisits.js sitePath)
  source: { type: String, required: true }, // "Instagram", "LinkedIn", "Direct"…
  campaign: { type: String, default: null }, // utm_campaign
  country: { type: String, default: "Unknown" },
  city: { type: String, default: null },
  device: { type: String },
  browser: { type: String },
  os: { type: String },

  pages: { type: Number, default: 0 }, // pages opened in this visit
  startedAt: { type: Date, required: true },
  lastSeenAt: { type: Date, required: true },
  // The pages this visitor has in front of them now: a random number per open
  // page and when it last said "still here". People who share one visitorHash
  // (same Wi-Fi, same phone model) are told apart by it.
  tabs: { type: [{ _id: false, id: String, at: Date }], default: undefined },
});

siteVisitorSchema.index({ lastSeenAt: 1 }, { expireAfterSeconds: 60 * 60 });

export const SiteVisitorModel =
  mongoose.models.SiteVisitor || mongoose.model("SiteVisitor", siteVisitorSchema);
