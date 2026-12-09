import mongoose, { Schema } from "mongoose";

// A user's own short domain, e.g. "go.brand.com" (lib/domains.js).
// The domain is also added to the Vercel project (lib/vercelDomains.js), so
// Vercel serves this app on it once the owner's DNS points to Vercel.
//
// status:
//   verify  Vercel needs a TXT record first, to prove the domain is theirs
//           (only when the domain is already used in another Vercel account)
//   dns     proven, but the DNS record (CNAME or A) is not set up yet
//   active  short links open on it
const domainSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },

    // Lower-case, no scheme or path. Unique across ALL users: one domain can
    // only belong to one account.
    hostname: { type: String, required: true, unique: true, lowercase: true, trim: true },

    status: { type: String, required: true, enum: ["verify", "dns", "active"], default: "dns" },

    // What the owner must add at their DNS provider, from Vercel's answer.
    // TXT records to prove ownership (status "verify").
    verification: [{ _id: false, type: { type: String }, domain: String, value: String }],
    // The record that points the domain to Vercel (status "dns").
    dnsRecord: {
      type: { type: String }, // "CNAME" or "A"
      name: String, // "go" for go.brand.com, "@" for brand.com
      value: String, // e.g. "cname.vercel-dns.com" or "76.76.21.21"
    },

    lastCheckedAt: { type: Date },
  },
  { timestamps: true },
);

// The Domains page lists a user's domains, oldest first.
domainSchema.index({ userId: 1, createdAt: 1 });

export const DomainModel = mongoose.models.Domain || mongoose.model("Domain", domainSchema);
