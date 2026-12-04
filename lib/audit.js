import { clientIp, hashIp } from "@/lib/rateLimit";
import { AuditLogModel } from "@/models/AuditLog";

// Writes one line to the user's activity log (models/AuditLog.js).
// Never throws: a log that can't be saved must not break a login or an edit,
// so a failure is only logged on the server.
//   await audit(user._id, "link.updated", { code: "fest", fields: ["longUrl"] }, request)
export async function audit(userId, action, details = {}, request = null) {
  try {
    await AuditLogModel.create({
      userId,
      action,
      details,
      ...(request
        ? {
            ipHash: hashIp(clientIp(request)),
            userAgent: (request.headers.get("user-agent") ?? "").slice(0, 200),
          }
        : {}),
    });
  } catch (error) {
    console.warn(`[audit] could not save ${action}: ${error.message}`);
  }
}

// What the Activity page gets for one entry.
export function publicAudit(entry) {
  return {
    id: String(entry._id),
    action: entry.action,
    details: entry.details ?? {},
    // Last 6 characters of the hash: enough to tell "same device or not", nothing more.
    device: entry.ipHash ? entry.ipHash.slice(-6) : null,
    userAgent: entry.userAgent ?? null,
    createdAt: entry.createdAt,
  };
}
