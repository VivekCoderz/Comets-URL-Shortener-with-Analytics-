import { getCurrentUser } from "@/lib/auth";
import { emailPrefs } from "@/lib/emailPrefs";
import { apiError, readJson } from "@/lib/errors";
import { emailConfig } from "@/lib/mailer";
import { emailPrefsSchema, firstIssue } from "@/lib/validators";
import { UserModel } from "@/models/User";

// The Email alerts page (/dashboard/emails).
//
// GET   /api/email/preferences                          →  200 { email, prefs, available }
// PATCH /api/email/preferences  { firstClick?, weekly? } →  200 (the same shape)
// prefs = { firstClick, weekly }. available = false while the site has no
// Gmail keys (lib/mailer.js): choices are saved, but nothing is sent yet.

function answer(user) {
  return Response.json({ email: user.email, prefs: emailPrefs(user), available: emailConfig() !== null });
}

export async function GET() {
  const user = await getCurrentUser(); // also connects to MongoDB
  if (!user) return apiError("UNAUTHORIZED", "Please log in", 401);
  return answer(user);
}

export async function PATCH(request) {
  const user = await getCurrentUser();
  if (!user) return apiError("UNAUTHORIZED", "Please log in", 401);

  const parsed = emailPrefsSchema.safeParse(await readJson(request));
  if (!parsed.success) return apiError("VALIDATION_ERROR", firstIssue(parsed.error), 400);

  const changes = Object.fromEntries(Object.entries(parsed.data).map(([kind, on]) => [`emailPrefs.${kind}`, on]));
  return answer(await UserModel.findByIdAndUpdate(user._id, { $set: changes }, { returnDocument: "after" }));
}
