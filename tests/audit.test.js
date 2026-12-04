import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

// Activity log (lib/audit.js, GET /api/audit): logins, failed logins and
// API key changes are recorded, never with a password or key, and each user
// only sees their own.

const cookieJar = new Map();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name) => (cookieJar.has(name) ? { name, value: cookieJar.get(name) } : undefined),
    set: (name, value) => cookieJar.set(name, value),
    delete: (name) => cookieJar.delete(name),
  }),
  headers: async () => new Headers(),
}));

const { connectDB } = await import("@/lib/db");
const { getRedis } = await import("@/lib/redis");
const { hashPassword, createToken, AUTH_COOKIE } = await import("@/lib/auth");
const { hashIp } = await import("@/lib/rateLimit");
const { UserModel } = await import("@/models/User");
const { AuditLogModel } = await import("@/models/AuditLog");
const { ApiKeyModel } = await import("@/models/ApiKey");
const { POST: LOGIN } = await import("@/app/api/auth/login/route");
const { POST: CREATE_KEY } = await import("@/app/api/keys/route");
const { GET: AUDIT } = await import("@/app/api/audit/route");

const tag = randomUUID().slice(0, 8);
const email = `audit-${tag}@comets-test.dev`;
const ip = `10.77.${tag.charCodeAt(2)}.9`;
let user, other;

const post = (handler, body) =>
  handler(
    new Request("http://localhost:3000/x", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": ip, "user-agent": "vitest" },
      body: JSON.stringify(body),
    }),
  );

beforeAll(async () => {
  await connectDB();
  user = await UserModel.create({ email, name: "A", passwordHash: await hashPassword("right-password-1") });
  other = await UserModel.create({ email: `audit2-${tag}@comets-test.dev`, name: "B", passwordHash: "x" });
});

afterAll(async () => {
  await AuditLogModel.deleteMany({ userId: { $in: [user._id, other._id] } });
  await ApiKeyModel.deleteMany({ userId: user._id });
  await UserModel.deleteMany({ _id: { $in: [user._id, other._id] } });
  await getRedis().del(`rl:auth:${hashIp(ip)}`);
});

describe("activity log", () => {
  it("records failed and successful logins, and new API keys without the key", async () => {
    expect((await post(LOGIN, { email, password: "wrong-password" })).status).toBe(401);
    expect((await post(LOGIN, { email, password: "right-password-1" })).status).toBe(200);

    cookieJar.set(AUTH_COOKIE, await createToken(user._id));
    const keyRes = await post(CREATE_KEY, { name: "Fest site", scopes: ["links:read"] });
    expect(keyRes.status).toBe(201);
    const { key } = await keyRes.json();

    const body = await (await AUDIT(new Request("http://localhost:3000/api/audit"))).json();
    expect(body.entries.map((e) => e.action)).toEqual(["api_key.created", "login", "login_failed"]);
    expect(body.entries[0].details).toMatchObject({ name: "Fest site", scopes: ["links:read"] });
    expect(JSON.stringify(body)).not.toContain(key);
    expect(JSON.stringify(body)).not.toContain(ip);
    expect(body.entries[1].userAgent).toBe("vitest");
    expect(body.nextBefore).toBeNull();
  });

  it("shows each user only their own entries, and needs a login", async () => {
    cookieJar.set(AUTH_COOKIE, await createToken(other._id));
    expect((await (await AUDIT(new Request("http://localhost:3000/api/audit"))).json()).entries).toEqual([]);
    cookieJar.clear();
    expect((await AUDIT(new Request("http://localhost:3000/api/audit"))).status).toBe(401);
  });
});
