import { connectDB } from "@/lib/db";
import { audit } from "@/lib/audit";
import { checkPassword, createToken, hashPassword, publicUser, setAuthCookie } from "@/lib/auth";
import { apiError, readJson } from "@/lib/errors";
import { claimGuestLinks } from "@/lib/guestLinks";
import { checkEmailLoginLock, checkLoginLimit, clientIp, loginLimitResponse, recordEmailLoginFailure } from "@/lib/rateLimit";
import { firstIssue, loginSchema } from "@/lib/validators";
import { UserModel } from "@/models/User";

// Same message for "no such email" and "wrong password", so nobody can use
// the login form to find out which emails have accounts (PRD FR-02).
const INVALID = "Invalid email or password";

// A hash to compare against when the email doesn't exist, so a wrong email
// takes as long as a wrong password (no timing hint either).
let dummyHash;

// POST /api/auth/login  { email, password }  →  200 { user } + cookie
// Links this browser made as a guest move to the account (lib/guestLinks.js).
export async function POST(request) {
  // Brute-force protection (PRD FR-11, CMT-67): checked first, before the body
  // is even read, so a blocked IP costs us one Redis call and nothing else.
  const limit = await checkLoginLimit(clientIp(request));
  if (!limit.ok) return loginLimitResponse(limit, apiError);

  const parsed = loginSchema.safeParse(await readJson(request));
  if (!parsed.success) return apiError("VALIDATION_ERROR", firstIssue(parsed.error), 400);
  const { email, password } = parsed.data;

  // Too many wrong passwords for this email lately, from any IP.
  const emailLock = await checkEmailLoginLock(email);
  if (!emailLock.ok) return loginLimitResponse(emailLock, apiError);

  await connectDB();
  // passwordHash has `select: false` in the model, so we ask for it here only.
  const user = await UserModel.findOne({ email }).select("+passwordHash");

  dummyHash ??= await hashPassword("not-a-real-password");
  const ok = await checkPassword(password, user?.passwordHash ?? dummyHash);
  if (!user || !ok || user.status !== "active") {
    await recordEmailLoginFailure(email);
    if (user) await audit(user._id, "login_failed", {}, request);
    return apiError("INVALID_CREDENTIALS", INVALID, 401);
  }

  user.lastLoginAt = new Date();
  await user.save();

  await setAuthCookie(await createToken(user._id, user.sessionVersion));
  await audit(user._id, "login", {}, request);
  await claimGuestLinks(user._id);
  return Response.json({ user: publicUser(user) });
}
