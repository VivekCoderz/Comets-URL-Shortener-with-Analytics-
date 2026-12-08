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

// ---- Addresses our own server may connect to (link checker) ------------------
// The broken-link checker (lib/linkCheck.js) makes a real request from OUR
// server. If that request reached 127.0.0.1, 10.x or the cloud metadata
// address 169.254.169.254, anyone could use it to look inside our network
// (SSRF). So every IP address the checker is about to connect to must pass
// isPublicIp(), which is stricter than isPrivateHost(): it also refuses the
// "documentation", "benchmark" and other special-use ranges, and for IPv6 it
// only allows normal internet addresses (2000::/3).
//   ip  a bare address from a DNS answer, e.g. "93.184.215.14" or "2606:2800::1"

// Extra IPv4 ranges that are never real internet servers.
function isSpecialIpv4(ip) {
  const [a, b, c] = ip.split(".").map(Number);
  return (
    (a === 192 && b === 0 && c === 0) || // 192.0.0.0/24 IETF protocol assignments
    (a === 192 && b === 0 && c === 2) || // 192.0.2.0/24 documentation (TEST-NET-1)
    (a === 198 && (b === 18 || b === 19)) || // 198.18.0.0/15 benchmarking
    (a === 198 && b === 51 && c === 100) || // 198.51.100.0/24 documentation (TEST-NET-2)
    (a === 203 && b === 0 && c === 113) // 203.0.113.0/24 documentation (TEST-NET-3)
  );
}

function isPublicIpv4(ip) {
  // Exactly four plain decimal numbers 0-255 ("a.b.c.d"), nothing else.
  if (!/^\d{1,3}(\.\d{1,3}){3}$/.test(ip)) return false;
  if (ip.split(".").some((part) => Number(part) > 255)) return false;
  return !isPrivateIpv4(ip) && !isSpecialIpv4(ip);
}

function isPublicIpv6(ip) {
  const g = ipv6Groups(ip); // null for anything odd, e.g. a "%eth0" zone id
  if (!g) return false;
  const zerosUpTo = (count) => g.slice(0, count).every((group) => group === 0);
  // Forms that carry an IPv4 address inside: judge the IPv4 address.
  if (zerosUpTo(6)) return isPublicIpv4(groupsToIpv4(g[6], g[7])); // ::a.b.c.d, ::, ::1
  if (zerosUpTo(5) && g[5] === 0xffff) return isPublicIpv4(groupsToIpv4(g[6], g[7])); // ::ffff:a.b.c.d
  if (zerosUpTo(4) && g[4] === 0xffff && g[5] === 0) return isPublicIpv4(groupsToIpv4(g[6], g[7])); // ::ffff:0:a.b.c.d
  if (g[0] === 0x64 && g[1] === 0xff9b) {
    // 64:ff9b::/96 NAT64 carries an IPv4; 64:ff9b:1::/48 is for local use only.
    return g.slice(2, 6).every((group) => group === 0) && isPublicIpv4(groupsToIpv4(g[6], g[7]));
  }
  if (g[0] === 0x2002) return isPublicIpv4(groupsToIpv4(g[1], g[2])); // 6to4
  // Everything else must be a normal internet address (2000::/3) ...
  if ((g[0] & 0xe000) !== 0x2000) return false;
  // ... but not 2001::/23 (Teredo and other IETF special use), 2001:db8::/32
  // (documentation) or 3fff::/20 (documentation).
  if (g[0] === 0x2001 && g[1] < 0x200) return false;
  if (g[0] === 0x2001 && g[1] === 0xdb8) return false;
  if (g[0] === 0x3fff && g[1] < 0x1000) return false;
  return true;
}

// true only for an address on the public internet. Anything we can't read
// (not an IP, odd format) is false, so the checker refuses it.
export function isPublicIp(ip) {
  const text = String(ip ?? "").replace(/^\[|\]$/g, "");
  return text.includes(":") ? isPublicIpv6(text) : isPublicIpv4(text);
}
