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

// Turns an IPv6 address into its 8 groups (numbers 0-65535), or null when it
// is not a valid IPv6 address. Handles "::" shortening and a dotted IPv4 tail
// (::ffff:1.2.3.4). new URL() already rewrites that tail as hex
// (::ffff:102:304), but raw text works too.
function ipv6Groups(ip) {
  let text = ip;
  const tail = /(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(text);
  if (tail) {
    const bytes = tail.slice(1).map(Number);
    if (bytes.some((byte) => byte > 255)) return null;
    const high = ((bytes[0] << 8) | bytes[1]).toString(16);
    const low = ((bytes[2] << 8) | bytes[3]).toString(16);
    text = `${text.slice(0, tail.index)}${high}:${low}`;
  }
  const halves = text.split("::");
  if (halves.length > 2) return null;
  const toGroups = (part) => (part === "" ? [] : part.split(":"));
  const head = toGroups(halves[0]);
  const rest = halves.length === 2 ? toGroups(halves[1]) : [];
  const zeros = 8 - head.length - rest.length; // groups hidden by "::"
  if (halves.length === 2 ? zeros < 1 : zeros !== 0) return null;
  const all = [...head, ...Array(zeros).fill("0"), ...rest];
  if (all.some((group) => !/^[0-9a-f]{1,4}$/i.test(group))) return null;
  return all.map((group) => parseInt(group, 16));
}

// Two 16-bit IPv6 groups → "a.b.c.d".
function groupsToIpv4(high, low) {
  return `${high >> 8}.${high & 255}.${low >> 8}.${low & 255}`;
}

function isPrivateIpv6(host) {
  const ip = host.replace(/^\[|\]$/g, "");
  if (!ip.includes(":")) return false;
  const g = ipv6Groups(ip);
  // Not a valid IPv6 address: refuse it to be safe (new URL() never gives one).
  if (!g) return true;

  // Some IPv6 ranges carry an IPv4 address inside them, so a link to one can
  // still reach 127.0.0.1 or 192.168.x. We pull the IPv4 out and apply the
  // same IPv4 rules. No DNS lookup: this is only about the address as written.
  const zerosUpTo = (count) => g.slice(0, count).every((group) => group === 0);
  // ::a.b.c.d (old "IPv4-compatible" form). Also covers :: and ::1, because
  // 0.0.0.0 and 0.0.0.1 are in the private 0.0.0.0/8 range.
  if (zerosUpTo(6)) return isPrivateIpv4(groupsToIpv4(g[6], g[7]));
  // ::ffff:a.b.c.d (IPv4-mapped), e.g. ::ffff:127.0.0.1 → ::ffff:7f00:1.
  if (zerosUpTo(5) && g[5] === 0xffff) return isPrivateIpv4(groupsToIpv4(g[6], g[7]));
  // 64:ff9b::a.b.c.d (NAT64, 64:ff9b::/96).
  if (g[0] === 0x64 && g[1] === 0xff9b && g.slice(2, 6).every((group) => group === 0)) {
    return isPrivateIpv4(groupsToIpv4(g[6], g[7]));
  }
  // 2002:AABB:CCDD:: (6to4, 2002::/16): the IPv4 is in the 2nd and 3rd groups.
  if (g[0] === 0x2002) return isPrivateIpv4(groupsToIpv4(g[1], g[2]));

  const first = g[0];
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
