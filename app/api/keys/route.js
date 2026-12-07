import { randomUUID } from "node:crypto";
import { audit } from "@/lib/audit";
import { createApiKeySchema, generateApiKey, hashApiKey, KEY_PREFIX_LENGTH, MAX_ACTIVE_KEYS, publicApiKey } from "@/lib/apiKey";
import { getCurrentUser } from "@/lib/auth";
import { apiError, readJson } from "@/lib/errors";
import { planFor } from "@/lib/plans";
import { getRedis } from "@/lib/redis";
import { firstIssue } from "@/lib/validators";
import { ApiKeyModel } from "@/models/ApiKey";

// API keys of the logged-in user (board task CMT-47, PRD FR-12).
//
//   POST /api/keys  { name, scopes }  →  201 { key, apiKey }
//        `key` is the full key: shown ONCE, never returned again.
//   GET  /api/keys                    →  200 { apiKeys }  (prefix only)
//   DELETE /api/keys/[id] revokes a key (see ./[id]/route.js).

const KEY_LOCK_SECONDS = 5; // how long the "creating a key" lock can live at most

export async function POST(request) {
  const user = await getCurrentUser(); // also connects to MongoDB
  if (!user) return apiError("UNAUTHORIZED", "Please log in", 401);

  const parsed = createApiKeySchema.safeParse(await readJson(request));
  if (!parsed.success) return apiError("VALIDATION_ERROR", firstIssue(parsed.error), 400);
  const { name, scopes } = parsed.data;

  // "Count, then create" is two steps: two requests at the same moment could
  // both count 4 and both create, going past the cap. So only one create per
  // user may run at a time. We use a short Redis lock (SET NX = only if the key
  // does not exist yet, EX 5 = it expires by itself after 5 s if we crash).
  // We chose this over a MongoDB transaction because it is simple, it works on
  // any MongoDB setup, and creating a key is rare, so a "try again" is fine.
  const redis = getRedis();
  const lockKey = `lock:apikeys:${user._id}`;
  const lockId = randomUUID();
  const gotLock = await redis.set(lockKey, lockId, { nx: true, ex: KEY_LOCK_SECONDS });
  if (!gotLock) {
    return apiError("KEY_CREATE_BUSY", "Another API key is being created right now. Please try again.", 409);
  }

  try {
    // Max 5 working keys on Free (more on Pro). Revoked keys don't count, so revoking one frees a slot.
    const plan = planFor(user);
    const maxKeys = Math.max(MAX_ACTIVE_KEYS, plan.apiKeys);
    const active = await ApiKeyModel.countDocuments({ userId: user._id, revokedAt: null });
    if (active >= maxKeys) {
      return apiError(
        "KEY_LIMIT_REACHED",
        `You can have at most ${maxKeys} active API keys. Revoke one to create a new key.`,
        409,
      );
    }

    const key = generateApiKey();
    const doc = await ApiKeyModel.create({
      userId: user._id,
      name,
      scopes,
      keyPrefix: key.slice(0, KEY_PREFIX_LENGTH),
      keyHash: hashApiKey(key), // only the hash is saved, never `key` itself
      rateLimitPerMin: plan.apiPerMinute,
    });

    await audit(user._id, "api_key.created", { name, prefix: doc.keyPrefix, scopes }, request);
    return Response.json({ key, apiKey: publicApiKey(doc) }, { status: 201 });
  } finally {
    // Release the lock, but only if it is still ours (it may have expired and
    // been taken by another request in the meantime).
    if ((await redis.get(lockKey)) === lockId) await redis.del(lockKey);
  }
}

// Newest first. Revoked keys are listed too (with revokedAt), so the user
// can see what was turned off; the page can hide them if it wants.
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return apiError("UNAUTHORIZED", "Please log in", 401);

  // keyHash has select: false in the model, so it is never loaded here.
  const keys = await ApiKeyModel.find({ userId: user._id }).sort({ createdAt: -1, _id: -1 });
  return Response.json({ apiKeys: keys.map(publicApiKey) });
}
