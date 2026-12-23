import { audit } from "@/lib/audit";
import { connectDB } from "@/lib/db";
import { createToken, hashPassword, publicUser, setAuthCookie } from "@/lib/auth";
import { apiError, readJson } from "@/lib/errors";
import { claimGuestLinks } from "@/lib/guestLinks";
import { loginLimitResponse, checkLoginLimit, clientIp } from "@/lib/rateLimit";
import { firstIssue, signupSchema } from "@/lib/validators";
import { UserModel } from "@/models/User";

// POST /api/auth/signup  { email, password, name? }  →  201 { user }
// Creates the account and logs the user in (sets the cookie). Links this browser
// made as a guest move to the new account (lib/guestLinks.js).
export async function POST(request) {
  // Brute-force protection (PRD FR-11, CMT-67): checked first, before the body
  // is even read, so a blocked IP costs us one Redis call and nothing else.
  const limit = await checkLoginLimit(clientIp(request));
  if (!limit.ok) return loginLimitResponse(limit, apiError);

  const parsed = signupSchema.safeParse(await readJson(request));
  if (!parsed.success) return apiError("VALIDATION_ERROR", firstIssue(parsed.error), 400);
  const { email, password, name } = parsed.data;

  await connectDB();
  let user;
  try {
    user = await UserModel.create({ email, name, passwordHash: await hashPassword(password) });
  } catch (error) {
    // 11000 = MongoDB "duplicate key": the unique index on email already has it.
    // We rely on the index instead of "find first, then create", because two
    // sign-ups with the same email at the same moment could both pass a find.
    if (error?.code === 11000) {
      return apiError("EMAIL_TAKEN", "This email is already registered", 409);
    }
    throw error;
  }

  await setAuthCookie(await createToken(user._id, user.sessionVersion));
  await audit(user._id, "signup", {}, request);
  await claimGuestLinks(user._id);
  return Response.json({ user: publicUser(user) }, { status: 201 });
}
