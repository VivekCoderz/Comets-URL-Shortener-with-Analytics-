import { getEnv } from "@/lib/env";
import { apiError } from "@/lib/errors";

// Talks to the Vercel REST API to put custom domains on this project
// (lib/domains.js decides who may add what). Server only: it uses the
// VERCEL_API_TOKEN secret.
//
// Vercel's steps for a domain:
//   1. add it to the project              POST   /v10/projects/:id/domains
//   2. if it is used in another Vercel account, prove it with a TXT record,
//      then ask Vercel to check            POST   /v9/projects/:id/domains/:name/verify
//   3. the owner points DNS at Vercel      GET    /v6/domains/:name/config
//      (misconfigured: false once the CNAME / A record is right)
//   4. remove                              DELETE /v9/projects/:id/domains/:name
// Vercel then gets the HTTPS certificate by itself.

const API = "https://api.vercel.com";
const TIMEOUT_MS = 10_000;

// Used when Vercel's answer has no recommendation (older API answers).
const DEFAULT_CNAME = "cname.vercel-dns.com";
const DEFAULT_A = "76.76.21.21";

// A Vercel answer we could not use. `code` is Vercel's error code
// (e.g. "domain_already_in_use"), `status` its HTTP status.
export class VercelError extends Error {
  constructor(message, { code = "unknown", status = 0 } = {}) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

function settings() {
  const env = getEnv();
  return { token: env.VERCEL_API_TOKEN, projectId: env.VERCEL_PROJECT_ID, teamId: env.VERCEL_TEAM_ID };
}

// All three variables set → the feature is on.
export function vercelConfigured() {
  const { token, projectId, teamId } = settings();
  return Boolean(token && projectId && teamId);
}

async function call(method, path, body) {
  const { token, teamId } = settings();
  const url = `${API}${path}${path.includes("?") ? "&" : "?"}teamId=${encodeURIComponent(teamId)}`;
  let res;
  try {
    res = await fetch(url, {
      method,
      headers: { authorization: `Bearer ${token}`, ...(body ? { "content-type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });
  } catch (error) {
    throw new VercelError(`Vercel did not answer: ${error?.message ?? error}`);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new VercelError(data?.error?.message ?? `Vercel answered ${res.status}`, {
      code: data?.error?.code ?? "unknown",
      status: res.status,
    });
  }
  return data;
}

const project = () => `/projects/${encodeURIComponent(settings().projectId)}`;
const domainPath = (hostname) => `${project()}/domains/${encodeURIComponent(hostname)}`;

export function addProjectDomain(hostname) {
  return call("POST", `/v10${project()}/domains`, { name: hostname });
}

export function getProjectDomain(hostname) {
  return call("GET", `/v9${domainPath(hostname)}`);
}

// Asks Vercel to look for the TXT record now. Fails (400) while it is missing.
export function verifyProjectDomain(hostname) {
  return call("POST", `/v9${domainPath(hostname)}/verify`);
}

export function getDomainConfig(hostname) {
  return call("GET", `/v6/domains/${encodeURIComponent(hostname)}/config`);
}

// Removing a domain that is not on the project counts as done.
export async function removeProjectDomain(hostname) {
  try {
    await call("DELETE", `/v9${domainPath(hostname)}`);
  } catch (error) {
    if (error instanceof VercelError && error.status === 404) return;
    throw error;
  }
}

const noDot = (value) => String(value).replace(/\.$/, "");

// The DNS record that points the domain at Vercel:
//   go.brand.com → CNAME go  → <Vercel's recommended CNAME>
//   brand.com    → A     @   → <Vercel's recommended IP>
// `apexName` is "brand.com" for both; `config` is getDomainConfig()'s answer.
export function dnsRecordFor(hostname, apexName, config) {
  const apex = !apexName || hostname === apexName;
  if (apex) {
    const ips = config?.recommendedIPv4?.find((r) => r.rank === 1)?.value ?? [];
    return { type: "A", name: "@", value: ips[0] ?? DEFAULT_A };
  }
  const cname = config?.recommendedCNAME?.find((r) => r.rank === 1)?.value;
  return {
    type: "CNAME",
    name: hostname.slice(0, -(apexName.length + 1)),
    value: cname ? noDot(cname) : DEFAULT_CNAME,
  };
}

// Reads the domain's state from Vercel and turns it into what we store on
// the Domain document: { status, verification, dnsRecord }.
// Tries the TXT check first when Vercel still wants one.
export async function readDomainState(hostname) {
  let domain = await getProjectDomain(hostname);
  if (!domain.verified) {
    try {
      domain = await verifyProjectDomain(hostname);
    } catch (error) {
      // 400 = the TXT record isn't there yet: an expected answer, not a failure.
      if (!(error instanceof VercelError) || error.status !== 400) throw error;
    }
  }
  const config = await getDomainConfig(hostname);
  const dnsRecord = dnsRecordFor(hostname, domain.apexName, config);
  const verification = (domain.verification ?? []).map(({ type, domain: name, value }) => ({ type, domain: name, value }));

  let status = "active";
  if (!domain.verified) status = "verify";
  else if (config.misconfigured) status = "dns";
  return { status, verification: domain.verified ? [] : verification, dnsRecord };
}

// Vercel's refusals in words the owner can act on.
export function vercelErrorResponse(error) {
  if (error instanceof VercelError) {
    if (error.code === "domain_already_in_use" || error.code === "domain_taken" || error.status === 409) {
      return apiError(
        "DOMAIN_IN_USE",
        "This domain is already used by another Vercel project. Remove it there first, then add it here.",
        409,
      );
    }
    if (error.code === "invalid_domain" || error.status === 400) {
      return apiError("VALIDATION_ERROR", "Vercel did not accept this domain name. Check the spelling.", 400);
    }
  }
  console.error(`[domains] Vercel error: ${error?.message ?? error}`);
  return apiError("VERCEL_ERROR", "Could not reach our hosting provider. Please try again in a minute.", 502);
}
