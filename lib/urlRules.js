// Pure URL rules used by longUrlSchema (lib/validators.js), so the forms in the
// browser and the route handlers on the server refuse the same URLs.
// No server-only code here.
//
// Why each rule exists (security review, board tasks CMT-66 / CMT-69):
//   - private / local addresses: a short link to http://192.168.1.1 or
//     http://localhost sends visitors into THEIR OWN network (router admin
//     pages, local dev servers). Nobody needs to shorten those publicly.
//   - user:password@host: "https://paypal.com@evil.example" looks like PayPal
//     but opens evil.example. A classic phishing trick, so it is refused.
//   - our own domain: a short link to a short link of ours could loop forever.

// "Example.COM." and "example.com" are the same host: lower-case, no trailing dot.
export function normalizeHost(hostname) {
  return String(hostname).toLowerCase().replace(/\.+$/, "");
}

// IPv4 private, loopback, link-local, carrier-grade NAT and "this network" ranges.
function isPrivateIpv4(host) {
  const parts = host.split(".").map(Number);
  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) {
    return false;
  }
  const [a, b] = parts;
  return (
    a === 0 || // 0.0.0.0/8
    a === 10 || // 10.0.0.0/8
    a === 127 || // loopback
    (a === 100 && b >= 64 && b <= 127) || // 100.64.0.0/10 carrier-grade NAT
    (a === 169 && b === 254) || // link-local (also cloud metadata 169.254.169.254)
    (a === 172 && b >= 16 && b <= 31) || // 172.16.0.0/12
    (a === 192 && b === 168) || // 192.168.0.0/16
    a >= 224 // multicast and reserved
  );
}

function isPrivateIpv6(host) {
  const ip = host.replace(/^\[|\]$/g, "");
  if (!ip.includes(":")) return false;
  if (ip === "::" || ip === "::1") return true;
  // IPv4 written inside IPv6, e.g. ::ffff:127.0.0.1 (the URL parser turns it into ::ffff:7f00:1).
  const mapped = /^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/i.exec(ip);
  if (mapped) {
    const high = parseInt(mapped[1], 16);
    const low = parseInt(mapped[2], 16);
    return isPrivateIpv4(`${high >> 8}.${high & 255}.${low >> 8}.${low & 255}`);
  }
  if (/^::ffff:\d+\.\d+\.\d+\.\d+$/i.test(ip)) return isPrivateIpv4(ip.slice(7));
  const first = parseInt(ip.split(":")[0] || "0", 16);
  return (
    (first & 0xfe00) === 0xfc00 || // fc00::/7 unique local
    (first & 0xffc0) === 0xfe80 || // fe80::/10 link-local
    (first & 0xff00) === 0xff00 // multicast
  );
}

// Names that only mean something inside a local network.
const LOCAL_SUFFIXES = ["localhost", "local", "internal", "intranet", "lan", "home.arpa"];

// true for localhost, *.local, 127.0.0.1, 10.x, 192.168.x, [::1] …
// `hostname` must come from new URL(), which already turns tricks such as
// http://2130706433 or http://0x7f.1 into plain 127.0.0.1.
export function isPrivateHost(hostname) {
  const host = normalizeHost(hostname);
  if (!host) return true;
  if (LOCAL_SUFFIXES.some((suffix) => host === suffix || host.endsWith(`.${suffix}`))) return true;
  // A single word with no dot (http://intranet, http://router) is a local name.
  if (!host.includes(".") && !host.includes(":")) return true;
  return isPrivateIpv4(host) || isPrivateIpv6(host);
}

// true when the URL has "user" or "user:password" before the host.
export function hasCredentials(url) {
  return url.username !== "" || url.password !== "";
}

// true when `url` points at our own short domain (any port, trailing dot, case).
export function isOwnHost(url, baseUrl) {
  return normalizeHost(url.hostname) === normalizeHost(new URL(baseUrl).hostname);
}
