import { NextResponse } from "next/server";
import { audit } from "@/lib/audit";
import { createToken, setAuthCookie } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { finishGoogleLogin, GOOGLE_STATE_COOKIE, googleConfig, readGoogleCookie, sameSecret } from "@/lib/googleAuth";
import { claimGuestLinks } from "@/lib/guestLinks";
import { ApiKeyModel } from "@/models/ApiKey";
import { UserModel } from "@/models/User";

// GET /api/auth/google/callback?code=…&state=…  (Google sends the browser here)
// On success: log in (or create the account) and go to the dashboard.
// On any problem: back to /login with a short error code, never details.
//
// Accounts: matched first by Google id, then by email. An existing
// email+password account is linked to Google only because Google confirmed
// the person owns that email (email_verified).
export async function GET(request) {
  const url = new URL(request.url);
  const fail = (code) => {
    const response = NextResponse.redirect(new URL(`/login?error=${code}`, request.url), 302);
    response.cookies.delete({ name: GOOGLE_STATE_COOKIE, path: "/api/auth/google" });
    return response;
  };

  const config = googleConfig();
  if (!config) return fail("google-off");
  if (url.searchParams.get("error")) return fail("google-cancelled"); // user pressed Cancel

  const saved = readGoogleCookie(request.cookies.get(GOOGLE_STATE_COOKIE)?.value);
  const code = url.searchParams.get("code");
  // The state must match the one we stored: stops someone logging you into their account.
  if (!saved || !code || !sameSecret(url.searchParams.get("state"), saved.state)) return fail("google");

  let profile;
  try {
    profile = await finishGoogleLogin(config, { code, verifier: saved.verifier, nonce: saved.nonce });
  } catch (error) {
    console.warn(`[google] sign-in failed: ${error.message}`);
    return fail("google");
  }

  await connectDB();
  let user = await UserModel.findOne({ googleId: profile.googleId });
  if (!user) {
    // Existing email account, not linked yet. Our sign-up doesn't verify email
    // ownership, but Google just did. So a password someone else may have set
    // on this email is removed, every old session is signed out and every
    // API key is revoked (stops "account pre-hijacking"). The owner can still use Google.
    user = await UserModel.findOneAndUpdate(
      { email: profile.email, googleId: { $exists: false } },
      { $set: { googleId: profile.googleId }, $unset: { passwordHash: 1 }, $inc: { sessionVersion: 1 } },
      { new: true },
    );
    if (user) {
      await audit(user._id, "google_linked", {}, request);
      // API keys don't carry sessionVersion (lib/apiKey.js), so keys that
      // person made would keep working. Revoke every active key as well.
      const revoked = await ApiKeyModel.updateMany(
        { userId: user._id, revokedAt: null },
        { $set: { revokedAt: new Date() } },
      );
      if (revoked.modifiedCount > 0) {
        await audit(user._id, "api_key.revoked", { reason: "google_linked", count: revoked.modifiedCount }, request);
      }
    }
  }
  let isNewAccount = false;
  if (!user) {
    try {
      isNewAccount = true;
      user = await UserModel.create({ email: profile.email, name: profile.name ?? undefined, googleId: profile.googleId });
    } catch (error) {
      // Two sign-ins at once created it already: use that one, but only if it
      // belongs to this same Google account.
      if (error?.code !== 11000) throw error;
      isNewAccount = false;
      user = await UserModel.findOne({ googleId: profile.googleId });
    }
  }
  if (!user || user.status !== "active") return fail("blocked");

  user.lastLoginAt = new Date();
  await user.save();
  await setAuthCookie(await createToken(user._id, user.sessionVersion));
  await audit(user._id, "login", { method: "google" }, request);
  // The account, new or old, gets the links this browser made as a guest.
  await claimGuestLinks(user._id);

  // ?signin= tells the dashboard which optional analytics event to send
  // (sign_up or login, method "google"; components/DashboardViewTracker.jsx).
  // It holds nothing private, and the tracker removes it from the address.
  const signin = isNewAccount ? "google_new" : "google";
  const response = NextResponse.redirect(new URL(`/dashboard?signin=${signin}`, request.url), 302);
  response.cookies.delete({ name: GOOGLE_STATE_COOKIE, path: "/api/auth/google" });
  return response;
}
