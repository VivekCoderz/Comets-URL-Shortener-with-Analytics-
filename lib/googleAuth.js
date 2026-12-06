import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { getEnv } from "@/lib/env";

// "Continue with Google": OAuth 2.0 authorization code flow with PKCE.
// No extra package: the code exchange is one fetch, and Google's ID token is
// checked with jose (already used for our own login cookie).
//
// 1. GET /api/auth/google            → we make a random state, PKCE verifier
//    and nonce, keep them in a short-lived httpOnly cookie, and send the
//    browser to Google.
// 2. GET /api/auth/google/callback   → Google sends the browser back with a
//    code. We check the state (stops login CSRF), swap the code + verifier
//    for tokens (stops a stolen code being used), and verify the ID token:
//    Google's signature, issuer, audience (our client id), expiry and our
//    nonce (stops token replay). Only a verified email is accepted.

const AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const GOOGLE_KEYS = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));
const ISSUERS = ["https://accounts.google.com", "accounts.google.com"];

export const GOOGLE_STATE_COOKIE = "g_oauth";
export const GOOGLE_STATE_SECONDS = 10 * 60; // the user has 10 minutes to finish

// null when Google sign-in isn't set up (both values are needed).
export function googleConfig() {
  const env = getEnv();
  if (!env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) return null;
  return {
    clientId: env.NEXT_PUBLIC_GOOGLE_CLIENT_ID,
    clientSecret: env.GOOGLE_CLIENT_SECRET,
    redirectUri: `${env.NEXT_PUBLIC_BASE_URL.replace(/\/$/, "")}/api/auth/google/callback`,
  };
}

const random = () => randomBytes(32).toString("base64url");

// → { url, cookie } : where to send the browser, and what to remember.
export function startGoogleLogin(config) {
  const state = random();
  const verifier = random();
  const nonce = random();
  const challenge = createHash("sha256").update(verifier).digest("base64url");

  const url = new URL(AUTH_URL);
  url.search = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: config.redirectUri,
    response_type: "code",
    scope: "openid email profile",
    state,
    nonce,
    code_challenge: challenge,
    code_challenge_method: "S256",
    prompt: "select_account",
  }).toString();

  return { url: url.toString(), cookie: JSON.stringify({ state, verifier, nonce }) };
}

// Compares two strings in constant time (no timing hints for an attacker).
export function sameSecret(a, b) {
  const left = Buffer.from(String(a ?? ""));
  const right = Buffer.from(String(b ?? ""));
  return left.length === right.length && left.length > 0 && timingSafeEqual(left, right);
}

// Reads the cookie set in step 1. → { state, verifier, nonce } or null
export function readGoogleCookie(value) {
  try {
    const parsed = JSON.parse(value ?? "");
    return parsed?.state && parsed?.verifier && parsed?.nonce ? parsed : null;
  } catch {
    return null;
  }
}

// Swaps the code for tokens and verifies the ID token.
// → { googleId, email, name } or throws.
export async function finishGoogleLogin(config, { code, verifier, nonce }) {
  const response = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: config.clientId,
      client_secret: config.clientSecret,
      redirect_uri: config.redirectUri,
      grant_type: "authorization_code",
      code_verifier: verifier,
    }),
    signal: AbortSignal.timeout(8000),
  });
  const tokens = await response.json().catch(() => null);
  if (!response.ok || !tokens?.id_token) throw new Error(`token exchange failed (${response.status})`);

  const { payload } = await jwtVerify(tokens.id_token, GOOGLE_KEYS, {
    issuer: ISSUERS,
    audience: config.clientId,
    algorithms: ["RS256"],
  });
  if (!sameSecret(payload.nonce, nonce)) throw new Error("nonce mismatch");
  if (payload.email_verified !== true || typeof payload.email !== "string") throw new Error("email not verified");

  return {
    googleId: String(payload.sub),
    email: payload.email.toLowerCase(),
    name: typeof payload.name === "string" ? payload.name.slice(0, 100) : null,
  };
}
