import mongoose, { Schema } from "mongoose";

// What happened on an account, for the user's own "Activity" page
// (lib/audit.js). Security events (logins, failed logins, API keys, plan)
// and link changes. Kept 90 days, then MongoDB deletes it (TTL index).
// Never stores a raw IP (only the salted hash) or any password or key.
export const AUDIT_ACTIONS = [
  "signup",
  "login",
  "login_failed",
  "logout",
  "logout_all", // "Log out of all devices" (POST /api/auth/logout-all)
  "google_linked",
  "link.created",
  "link.bulk_created",
  "link.updated",
  "link.deleted",
  "link.routing_updated",
  "api_key.created",
  "api_key.revoked",
  "domain.added",
  "domain.removed",
  "plan.changed",
];

const auditLogSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
  action: { type: String, required: true, enum: AUDIT_ACTIONS },
  // Short, safe details, e.g. { code: "fest", fields: ["longUrl"] }.
  details: { type: Schema.Types.Mixed, default: {} },
  ipHash: { type: String },
  userAgent: { type: String, maxlength: 200 },
  createdAt: { type: Date, default: Date.now },
});

auditLogSchema.index({ userId: 1, createdAt: -1 });
auditLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: 90 * 24 * 60 * 60 });

export const AuditLogModel = mongoose.models.AuditLog || mongoose.model("AuditLog", auditLogSchema);
