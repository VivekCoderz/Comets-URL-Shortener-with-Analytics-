import mongoose, { Schema } from "mongoose";

export const REPORT_REASONS = ["phishing", "malware", "spam", "scam", "other"];

// A visitor's report that a short link is harmful (public /report page).
// Never stores who reported it: only a salted hash of the IP (lib/rateLimit.js
// hashIp), used to count each person once per link.
const abuseReportSchema = new Schema(
  {
    linkId: { type: Schema.Types.ObjectId, ref: "Link", required: true },
    code: { type: String, required: true }, // the short code as reported
    reason: { type: String, required: true, enum: REPORT_REASONS },
    details: { type: String, trim: true, maxlength: 500 },
    ipHash: { type: String, required: true },
    status: { type: String, enum: ["open", "reviewed"], default: "open" },
  },
  { timestamps: true },
);

// One report per person per link: a second one is ignored, not counted twice.
abuseReportSchema.index({ linkId: 1, ipHash: 1 }, { unique: true });
// The owner's Guardian page lists the newest reports on their links.
abuseReportSchema.index({ linkId: 1, createdAt: -1 });

export const AbuseReportModel =
  mongoose.models.AbuseReport || mongoose.model("AbuseReport", abuseReportSchema);
