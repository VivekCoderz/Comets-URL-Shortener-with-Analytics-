import { connection } from "next/server";
import { contactEmail, siteUrl } from "@/lib/site";

// /.well-known/security.txt (RFC 9116): tells security researchers how to
// report a problem to us. Contact is the email when set, else the report form.
export async function GET() {
  await connection(); // the Expires date is worked out per request
  const email = contactEmail();
  // RFC 9116 wants an expiry under a year away; 180 days, rolling.
  const expires = new Date(Date.now() + 180 * 24 * 60 * 60 * 1000).toISOString();
  const lines = [
    `Contact: ${email ? `mailto:${email}` : `${siteUrl()}/report`}`,
    `Expires: ${expires}`,
    "Preferred-Languages: en, hi",
    `Canonical: ${siteUrl()}/.well-known/security.txt`,
    `Policy: ${siteUrl()}/acceptable-use`,
  ];
  return new Response(`${lines.join("\n")}\n`, {
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=86400" },
  });
}
