import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

// Security fixes for password-protected links:
//   1. The click limit (maxClicks) also holds for password links: the redirect
//      only READS the count, and the unlock route uses up the click after the
//      RIGHT password. Viewing the password page and wrong passwords use up nothing.
//   2. A per-LINK ceiling on wrong passwords (100 per hour from all IPs together),
//      on top of the per-IP lockout, so changing IPs doesn't give endless guesses.
//
// Real MongoDB and Redis from .env.local. pushClickEvent is a spy, and after()
// runs its task straight away (outside a request it would not run at all).

const pushClickEvent = vi.fn(async () => {});
vi.mock("@/lib/clicks", async (importOriginal) => ({
  ...(await importOriginal()),
  pushClickEvent,
}));

vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal()),
  connection: async () => {},
  after: (task) => (typeof task === "function" ? task() : task),
}));

const { connectDB } = await import("@/lib/db");
const { getRedis } = await import("@/lib/redis");
const { hashIp } = await import("@/lib/rateLimit");
const { LinkModel } = await import("@/models/Link");
const { GET: REDIRECT } = await import("@/app/[code]/route");
const { POST: UNLOCK } = await import("@/app/api/r/[code]/unlock/route");

// Made up per run (not a fixed string), so secret scanners do not flag it.
const PASSWORD = `pw-${randomUUID()}`;
const tag = randomUUID().slice(0, 8);
const codes = [];
let passwordHash;

// Made-up IPs, unique per test file run, so lockouts never leak between tests.
let ipCounter = 0;
const usedIps = [];
const newIp = () => {
  const ip = `198.51.${parseInt(tag.slice(0, 2), 16)}.${++ipCounter}`;
  usedIps.push(ip);
  return ip;
};

async function makeLink(extra = {}) {
  const code = `pw${tag}${codes.length}`;
  codes.push(code);
  await LinkModel.create({
    code,
    longUrl: `https://example.com/pw/${code}`,
    createdVia: "guest",
    passwordHash,
    ...extra,
  });
  return code;
}

function unlock(code, password, ip, accept) {
  const headers = { "content-type": "application/json", "x-forwarded-for": ip, "x-real-ip": ip };
  if (accept) headers.accept = accept;
  return UNLOCK(
    new Request(`http://localhost:3000/api/r/${code}/unlock`, {
      method: "POST",
      headers,
      body: JSON.stringify({ password }),
    }),
    { params: Promise.resolve({ code }) },
  );
}

function openLink(code) {
  return REDIRECT(
    new Request(`http://localhost:3000/${code}`, {
      headers: { "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0" },
    }),
    { params: Promise.resolve({ code }) },
  );
}

const hits = async (code) => Number((await getRedis().get(`link:hits:${code}`)) ?? 0);
const pathOf = (res) => new URL(res.headers.get("location")).pathname;

beforeAll(async () => {
  await connectDB();
  passwordHash = await bcrypt.hash(PASSWORD, 4); // low cost: fast tests
});

beforeEach(() => {
  pushClickEvent.mockClear();
  vi.spyOn(console, "info").mockImplementation(() => {});
});

afterAll(async () => {
  await LinkModel.deleteMany({ code: { $in: codes } });
  const keys = codes.flatMap((code) => [
    `link:${code}`,
    `link:hits:${code}`,
    `rl:pwfail-link:${code}`,
    ...usedIps.map((ip) => `pwfail:${code}:${hashIp(ip)}`),
  ]);
  await getRedis().del(...keys);
});

describe("password links respect maxClicks", () => {
  it("viewing the password page does not use up a click", async () => {
    const code = await makeLink({ maxClicks: 1 });

    for (let i = 0; i < 3; i++) {
      const res = await openLink(code);
      expect(res.status).toBe(302);
      expect(pathOf(res)).toBe(`/p/${code}`);
    }
    expect(await hits(code)).toBe(0);
  });

  it("wrong passwords do not use up a click", async () => {
    const code = await makeLink({ maxClicks: 1 });

    expect((await unlock(code, "wrong", newIp())).status).toBe(401);
    expect((await unlock(code, "wrong", newIp())).status).toBe(401);
    expect(await hits(code)).toBe(0);
    expect(pushClickEvent).not.toHaveBeenCalled();
  });

  it("maxClicks=1: the first right unlock works, the second is blocked", async () => {
    const code = await makeLink({ maxClicks: 1 });

    const first = await unlock(code, PASSWORD, newIp());
    expect(first.status).toBe(302);
    expect(first.headers.get("location")).toBe(`https://example.com/pw/${code}`);
    expect(pushClickEvent).toHaveBeenCalledTimes(1);

    // Second unlock (another IP, right password): expired, no click recorded.
    const second = await unlock(code, PASSWORD, newIp());
    expect(second.status).toBe(302);
    expect(pathOf(second)).toBe("/expired");
    expect(pushClickEvent).toHaveBeenCalledTimes(1);

    // The password page itself (JSON caller) gets 410 LINK_EXPIRED.
    const json = await unlock(code, PASSWORD, newIp(), "application/json");
    expect(json.status).toBe(410);
    expect((await json.json()).error.code).toBe("LINK_EXPIRED");

    // And the short link now goes to the expired page, not the password page.
    expect(pathOf(await openLink(code))).toBe("/expired");
  });

  it("over the limit with a fallback URL → the fallback, like the redirect", async () => {
    const fallbackUrl = `https://example.com/fallback/${tag}`;
    const code = await makeLink({ maxClicks: 1, routing: { fallbackUrl } });

    expect((await unlock(code, PASSWORD, newIp())).headers.get("location")).toBe(`https://example.com/pw/${code}`);

    const blocked = await unlock(code, PASSWORD, newIp());
    expect(blocked.headers.get("location")).toBe(fallbackUrl);
    const json = await unlock(code, PASSWORD, newIp(), "application/json");
    expect(json.status).toBe(200);
    expect((await json.json()).url).toBe(fallbackUrl);
    expect((await openLink(code)).headers.get("location")).toBe(fallbackUrl);
  });
});

describe("per-link wrong-password ceiling", () => {
  it("counts wrong tries from all IPs, then blocks the link for everyone (429)", async () => {
    const code = await makeLink();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    // Different IPs each time: the per-IP lockout never triggers.
    expect((await unlock(code, "wrong", newIp())).status).toBe(401);
    expect((await unlock(code, "wrong", newIp())).status).toBe(401);
    expect(Number(await getRedis().get(`rl:pwfail-link:${code}`))).toBe(2);

    // Jump close to the ceiling instead of making 100 slow requests.
    await getRedis().set(`rl:pwfail-link:${code}`, 99, { ex: 3600 });
    expect((await unlock(code, "wrong", newIp())).status).toBe(401); // the 100th wrong try

    const over = await unlock(code, "wrong", newIp()); // the 101st
    expect(over.status).toBe(429);
    expect(Number(over.headers.get("retry-after"))).toBeGreaterThan(0);
    expect((await over.json()).error.code).toBe("TOO_MANY_ATTEMPTS");

    // A brand-new IP with the RIGHT password is still refused for this window.
    const fresh = await unlock(code, PASSWORD, newIp());
    expect(fresh.status).toBe(429);
    expect(pushClickEvent).not.toHaveBeenCalled();
    expect(warn.mock.calls.some(([line]) => String(line).startsWith("[unlock]"))).toBe(true);
  });

  it("the ceiling of one link does not block another link", async () => {
    const locked = await makeLink();
    const other = await makeLink();
    vi.spyOn(console, "warn").mockImplementation(() => {});
    await getRedis().set(`rl:pwfail-link:${locked}`, 101, { ex: 3600 });

    expect((await unlock(locked, PASSWORD, newIp())).status).toBe(429);
    expect((await unlock(other, PASSWORD, newIp())).status).toBe(302);
  });
});
