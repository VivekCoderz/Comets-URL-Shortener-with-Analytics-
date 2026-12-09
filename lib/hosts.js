import { getEnv } from "@/lib/env";

// Which host a request came in on. No database code here, so proxy.js can
// use it too (lib/domains.js has the custom-domain lookups).

export function mainHost() {
  return new URL(getEnv({ publicOnly: true }).NEXT_PUBLIC_BASE_URL).host.toLowerCase();
}

// "go.brand.com:443" → "go.brand.com"
export function stripPort(host) {
  return String(host ?? "").toLowerCase().replace(/:\d+$/, "");
}

// The main site, a Vercel preview, or a laptop: every link opens here.
// Any other host is someone's custom domain (models/Domain.js).
export function isMainHost(host) {
  const name = stripPort(host);
  if (!name) return true;
  if (name === stripPort(mainHost())) return true;
  if (name === "localhost" || name === "127.0.0.1" || name === "[::1]") return true;
  return name.endsWith(".vercel.app");
}
