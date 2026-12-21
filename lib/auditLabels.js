// Labels for the activity log (models/AuditLog.js), shared by the user's
// Activity page and the admin page: [icon, text] per action, and one short
// line of details per entry.

export const AUDIT_LABELS = {
  signup: ["🎉", "Created your account"],
  login: ["🔓", "Logged in"],
  login_failed: ["⚠️", "Failed login attempt"],
  logout: ["🚪", "Logged out"],
  logout_all: ["🚪", "Logged out of all devices"],
  google_linked: ["🔗", "Linked Google sign-in"],
  "link.created": ["🔗", "Created a link"],
  "link.bulk_created": ["📦", "Bulk shortened links"],
  "link.updated": ["✏️", "Edited a link"],
  "link.deleted": ["🗑️", "Deleted a link"],
  "link.routing_updated": ["🧭", "Changed smart routing"],
  "api_key.created": ["🔑", "Created an API key"],
  "api_key.revoked": ["⛔", "Revoked an API key"],
  "domain.added": ["🌐", "Added a custom domain"],
  "domain.removed": ["🌐", "Removed a custom domain"],
  "plan.changed": ["⭐", "Changed plan"],
};

// One readable line of details for each kind of entry.
export function describeAudit(entry) {
  const d = entry.details ?? {};
  if (d.code && d.fields) return `/${d.code} · ${d.fields.join(", ")}`;
  if (d.code && d.rules !== undefined) return `/${d.code} · ${d.rules} rules, ${d.variants} variants`;
  if (d.code) return `/${d.code}${d.via ? ` · via ${d.via}` : ""}`;
  if (d.total !== undefined) return `${d.created} created, ${d.existing} already yours, ${d.failed} failed (of ${d.total})`;
  if (d.prefix) return `${d.name} (${d.prefix}…)`;
  if (d.reason === "google_linked") return `${d.count} key${d.count === 1 ? "" : "s"}, revoked when Google was linked`;
  if (d.to) return `${d.from} → ${d.to}`;
  if (d.hostname) return d.hostname;
  return "";
}
