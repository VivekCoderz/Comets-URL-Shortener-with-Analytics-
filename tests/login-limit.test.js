import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it, vi } from "vitest";

// Login and sign-up limit per IP (board task CMT-67, PRD FR-11):
// 10 tries in 15 minutes, the 11th gets 429 with Retry-After.
// Real Redis with a random key prefix, so real counters are never touched.

vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal()),
  connection: async () => {},
}));

const { checkLoginLimit, LOGIN_LIMIT, LOGIN_WINDOW_SECONDS, hashIp } = await import("@/lib/rateLimit");
const { getRedis } = await import("@/lib/redis");
const { POST: LOGIN } = await import("@/app/api/auth/login/route");

const prefix = `test-${randomUUID().slice(0, 8)}:`;
const routeIp = `192.0.2.${Math.floor(Math.random() * 200) + 20}`;

afterAll(async () => {
  const keys = await getRedis().keys(`${prefix}*`);
  if (keys.length) await getRedis().del(...keys);
  await getRedis().del(`rl:auth:${hashIp(routeIp)}`);
  // The wrong-password lock for the made-up email used below.
  await getRedis().del(`rl:login-email:${hashIp(`nobody-${prefix.slice(5, 13)}@test.dev`)}`);
});

describe("checkLoginLimit", () => {
  it(`allows ${LOGIN_LIMIT} tries, then blocks the next one`, async () => {
    for (let i = 0; i < LOGIN_LIMIT; i++) {
      expect((await checkLoginLimit("1.2.3.4", { prefix })).ok).toBe(true);
    }
    const blocked = await checkLoginLimit("1.2.3.4", { prefix });
    expect(blocked.ok).toBe(false);
    expect(blocked.retryAfter).toBeGreaterThan(0);
    expect(blocked.retryAfter).toBeLessThanOrEqual(LOGIN_WINDOW_SECONDS);
  });

  it("does not block a different IP", async () => {
    expect((await checkLoginLimit("5.6.7.8", { prefix })).ok).toBe(true);
  });

  it("never stores the raw IP in the Redis key", async () => {
    const keys = await getRedis().keys(`${prefix}*`);
    expect(keys.some((key) => key.includes("1.2.3.4"))).toBe(false);
  });
});

describe("POST /api/auth/login", () => {
  it("the 11th login from one IP gets 429 with Retry-After", async () => {
    const statuses = [];
    let last;
    for (let i = 0; i <= LOGIN_LIMIT; i++) {
      last = await LOGIN(
        new Request("http://localhost:3000/api/auth/login", {
          method: "POST",
          headers: { "content-type": "application/json", "x-forwarded-for": routeIp },
          body: JSON.stringify({ email: `nobody-${prefix.slice(5, 13)}@test.dev`, password: "wrong-pass" }),
        }),
      );
      statuses.push(last.status);
    }
    expect(statuses.slice(0, LOGIN_LIMIT).every((status) => status === 401)).toBe(true);
    expect(last.status).toBe(429);
    expect(Number(last.headers.get("retry-after"))).toBeGreaterThan(0);
    expect((await last.json()).error.code).toBe("RATE_LIMITED");
  });
});
