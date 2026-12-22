import mongoose, { Schema } from "mongoose";

// One document per page opened, or action taken, on our own website
// (lib/siteVisits.js). Only the admin page reads it. Kept 90 days, like the
// activity log, then MongoDB deletes it. No raw IP and no full user-agent.
const siteEventSchema = new Schema({
  type: { type: String, required: true, enum: ["view", "action"] },
  path: { type: String, required: true },
  action: { type: String }, // "qr_download"… only when type = "action"
  detail: { type: String }, // e.g. which page the link was shortened from

  visitId: { type: String, required: true },
  visitorHash: { type: String, required: true },
  userId: { type: Schema.Types.ObjectId, ref: "User", default: null },
  team: { type: Boolean, default: false },

  source: { type: String, required: true },
  campaign: { type: String, default: null },
  country: { type: String, default: "Unknown" },
  city: { type: String, default: null },
  device: { type: String },
  browser: { type: String },
  os: { type: String },

  at: { type: Date, required: true },
});

siteEventSchema.index({ at: 1 }, { expireAfterSeconds: 90 * 24 * 60 * 60 });
siteEventSchema.index({ visitId: 1, at: -1 });
siteEventSchema.index({ userId: 1, at: -1 });

export const SiteEventModel = mongoose.models.SiteEvent || mongoose.model("SiteEvent", siteEventSchema);
