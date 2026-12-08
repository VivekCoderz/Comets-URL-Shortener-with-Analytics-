import dns from "node:dns";
import http from "node:http";
import https from "node:https";
import { isPublicIp } from "@/lib/urlRules";
import { longUrlSchema } from "@/lib/validators";

// Broken-link checker: does a link's destination still work?
// POST /api/links/[id]/check calls checkLink(link.longUrl).
//
// The danger here is SSRF (server-side request forgery): this code makes a
// request FROM OUR SERVER to a URL a user typed. Without care, a user could
// make our server open http://169.254.169.254/ (cloud secrets) or a service
// on 127.0.0.1 and read the answer. So:
//   1. Every URL (the first one and every redirect) must pass the same rules
//      as a new short link (longUrlSchema: http/https only, no private or
//      local host names, no user:password@, not our own domain).
//   2. Only ports 80 and 443.
//   3. We do the DNS lookup ourselves, inside the request (the "lookup"
//      option), and refuse it if ANY answer is not a public internet address
//      (isPublicIp in lib/urlRules.js). The address we check is exactly the
//      address the request then connects to, so a DNS name can't answer
//      "public" to a first check and "127.0.0.1" a moment later (DNS rebinding).
//   4. Redirects are followed by hand (at most 5), each one checked again.
//   5. HEAD first (no body); GET only when the server refuses HEAD (405/501).
//      We stop reading as soon as the status line and headers arrive, so we
//      never read the page body (well under the 64 KB budget).
//   6. One deadline of 8 seconds for the whole check, redirects included.
// The checker only reports a status code; it never returns the page content.

export const CHECK_USER_AGENT = "CometURLLinkChecker/1.0 (+https://cometurl.vercel.app)";
export const MAX_REDIRECTS = 5;
export const CHECK_TIMEOUT_MS = 8000;
// Each user may run 20 checks a minute (app/api/links/[id]/check/route.js).
export const CHECKS_PER_MINUTE = 20;
const ALLOWED_PORTS = [80, 443];
const REDIRECT_STATUSES = [301, 302, 303, 307, 308];

// An error with a message we can show to the user as it is.
class CheckError extends Error {}

// Port of a URL: new URL() leaves `port` empty when it is the default one.
function portOf(url) {
  if (url.port) return Number(url.port);
  return url.protocol === "https:" ? 443 : 80;
}

// Rule 1 + 2: is this URL allowed at all (before any network use)?
function validateUrl(text, allowedPorts) {
  const parsed = longUrlSchema.safeParse(text);
  if (!parsed.success) throw new CheckError(`Not checked: ${parsed.error.issues[0].message}`);
  const url = new URL(parsed.data);
  if (!allowedPorts.includes(portOf(url))) {
    throw new CheckError("Not checked: only ports 80 and 443 can be checked");
  }
  // A host written as an IP address ("http://93.184.215.14/") is not looked up
  // in DNS, so it must pass the public-address check here.
  const bareHost = url.hostname.replace(/^\[|\]$/g, "");
  if (/^[\d.]+$/.test(bareHost) || bareHost.includes(":")) {
    if (!isPublicIp(bareHost)) throw new CheckError("Not checked: the address is private or local");
  }
  return url;
}

// Rule 3: a DNS lookup that refuses private addresses. Node's http module
// calls it as lookup(hostname, options, callback); with options.all it wants
// the whole list, otherwise one (address, family).
function makeSafeLookup(resolve, isAllowedIp) {
  return function safeLookup(hostname, options, callback) {
    resolve(hostname, { ...options, all: true }, (error, addresses) => {
      if (error) return callback(error);
      if (!addresses?.length) return callback(new CheckError("Could not find the server (DNS)"));
      if (addresses.some((entry) => !isAllowedIp(entry.address))) {
        return callback(new CheckError("Not checked: the address is private or local"));
      }
      if (options?.all) return callback(null, addresses);
      return callback(null, addresses[0].address, addresses[0].family);
    });
  };
}

// One request (no redirect following). Resolves with { status, location }
// as soon as the headers arrive, then drops the connection.
function requestOnce(url, method, { lookup, signal }) {
  const client = url.protocol === "https:" ? https : http;
  return new Promise((resolve, reject) => {
    const req = client.request(
      url,
      {
        method,
        lookup,
        signal,
        agent: false, // a fresh connection, never a reused one
        headers: { "user-agent": CHECK_USER_AGENT, accept: "*/*" },
      },
      (res) => {
        resolve({ status: res.statusCode, location: res.headers.location ?? null });
        res.destroy(); // we only need the status: read no body at all
      },
    );
    req.on("error", reject);
    req.end();
  });
}

// Short, readable text for network errors.
function errorText(error, timedOut, timeoutMs) {
  if (timedOut) return `Timed out after ${timeoutMs / 1000} seconds`;
  if (error instanceof CheckError) return error.message;
  const code = error?.code ?? error?.cause?.code;
  if (code === "ENOTFOUND" || code === "EAI_AGAIN") return "Could not find the server (DNS)";
  if (code === "ECONNREFUSED") return "The server refused the connection";
  if (code === "ECONNRESET") return "The server closed the connection";
  if (typeof code === "string" && (code.startsWith("ERR_TLS") || code.includes("CERT"))) {
    return "The server's HTTPS certificate is not valid";
  }
  return "Could not reach the server";
}

// checkLink(url) → { ok, status, finalUrl, redirects, ms, checkedAt, error? }
//   ok         true when the last answer is 2xx or 3xx
//   status     HTTP status of the last answer (null if no answer at all)
//   finalUrl   where the redirects ended
//   redirects  how many redirects were followed
//   error      only when there was no usable answer (blocked, timeout, DNS…)
//
// `testOnly` exists ONLY for tests/link-check.test.js (the app never passes
// it): it lets a test pretend a name resolves to some address, reach its own
// server on 127.0.0.1 and use that server's random port.
export async function checkLink(longUrl, { timeoutMs = CHECK_TIMEOUT_MS, testOnly = {} } = {}) {
  const started = Date.now();
  const resolve = testOnly.resolve ?? dns.lookup;
  const isAllowedIp = testOnly.isAllowedIp ?? isPublicIp;
  const allowedPorts = testOnly.allowedPorts ?? ALLOWED_PORTS;
  const lookup = makeSafeLookup(resolve, isAllowedIp);

  // Rule 6: one timer for everything. Aborting cancels the open request.
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  let currentUrl = longUrl;
  let redirects = 0;
  let status = null;
  let error;
  try {
    let url = validateUrl(currentUrl, allowedPorts);
    while (true) {
      const options = { lookup, signal: controller.signal };
      let answer = await requestOnce(url, "HEAD", options);
      // Some servers don't support HEAD: ask again with GET.
      if (answer.status === 405 || answer.status === 501) answer = await requestOnce(url, "GET", options);
      status = answer.status;

      if (!REDIRECT_STATUSES.includes(status) || !answer.location) break;
      if (redirects >= MAX_REDIRECTS) throw new CheckError(`Too many redirects (more than ${MAX_REDIRECTS})`);
      redirects += 1;
      // Rule 4: the next address can be relative ("/new-page"); check it again.
      currentUrl = new URL(answer.location, url).href;
      url = validateUrl(currentUrl, allowedPorts);
    }
  } catch (caught) {
    error = errorText(caught, timedOut, timeoutMs);
    status = null; // no usable final answer
  } finally {
    clearTimeout(timer);
  }

  const result = {
    ok: !error && status >= 200 && status < 400,
    status,
    finalUrl: currentUrl,
    redirects,
    ms: Date.now() - started,
    checkedAt: new Date().toISOString(),
  };
  if (error) result.error = error;
  return result;
}
