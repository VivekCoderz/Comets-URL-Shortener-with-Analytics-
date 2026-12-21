import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

// The admin page's data (lib/admin.js, GET /api/admin/overview).
// Admin = an email in ADMIN_EMAILS that signed in with Google.

const cookieJar = new Map();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name) =>
      cookieJar.has(name) ? { name, value: cookieJar.get(name) } : undefined,
    set: (name, value) => cookieJar.set(name, value),
    delete: (name) => cookieJar.delete(name),
  }),
  headers: async () => new Headers(),
}));

const { connectDB } = await import("@/lib/db");
const { createToken, AUTH_COOKIE } = await import("@/lib/auth");
const { adminEmails, isAdmin } = await import("@/lib/admin");
const { UserModel } = await import("@/models/User");
const { GET: OVERVIEW } = await import("@/app/api/admin/overview/route");
const { GET: ME } = await import("@/app/api/auth/me/route");

const tag = randomUUID().slice(0, 8);
const adminEmail = `admin-${tag}@comets-test.dev`;
const savedAdminEmails = process.env.ADMIN_EMAILS;
let admin, passwordTwin, someoneElse;

async function asUser(user, handler) {
  cookieJar.clear();
  if (user) cookieJar.set(AUTH_COOKIE, await createToken(user._id));
  return handler(new Request("http://localhost:3000/api/admin/overview"));
}

beforeAll(async () => {
  process.env.ADMIN_EMAILS = ` ${adminEmail.toUpperCase()} , other-${tag}@comets-test.dev`;
  await connectDB();
  admin = await UserModel.create({ email: adminEmail, googleId: `g-admin-${tag}` });
  // Same email list entry, but a password account: Google never checked it.
  passwordTwin = await UserModel.create({ email: `other-${tag}@comets-test.dev`, passwordHash: "unused" });
  someoneElse = await UserModel.create({ email: `user-${tag}@comets-test.dev`, googleId: `g-user-${tag}` });
});

afterAll(async () => {
  if (savedAdminEmails === undefined) delete process.env.ADMIN_EMAILS;
  else process.env.ADMIN_EMAILS = savedAdminEmails;
  const ids = [admin, passwordTwin, someoneElse].filter(Boolean).map((u) => u._id);
  await UserModel.deleteMany({ _id: { $in: ids } });
});

describe("who is an admin", () => {
  it("reads ADMIN_EMAILS, trimmed and in lower case", () => {
    expect(adminEmails()).toEqual([adminEmail, `other-${tag}@comets-test.dev`]);
  });

  it("needs a listed email and Google sign-in", () => {
    expect(isAdmin(admin)).toBe(true);
    expect(isAdmin(passwordTwin)).toBe(false);
    expect(isAdmin(someoneElse)).toBe(false);
    expect(isAdmin(null)).toBe(false);
  });

  it("nobody is an admin without ADMIN_EMAILS", () => {
    const saved = process.env.ADMIN_EMAILS;
    delete process.env.ADMIN_EMAILS;
    try {
      expect(adminEmails()).toEqual([]);
      expect(isAdmin(admin)).toBe(false);
    } finally {
      process.env.ADMIN_EMAILS = saved;
    }
  });
});

describe("GET /api/admin/overview", () => {
  it("is a 404 for guests, other users and a password account with a listed email", async () => {
    for (const user of [null, someoneElse, passwordTwin]) {
      const res = await asUser(user, OVERVIEW);
      expect(res.status).toBe(404);
      expect((await res.json()).error.code).toBe("NOT_FOUND");
    }
  });

  it("gives an admin the numbers, without passwords or IPs", async () => {
    const res = await asUser(admin, OVERVIEW);
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const { overview } = await res.json();
    expect(overview.users.total).toBeGreaterThanOrEqual(3);
    expect(overview.users.today).toBeGreaterThanOrEqual(3);
    expect(Object.keys(overview.users.byPlan)).toEqual(expect.arrayContaining(["free", "pro", "business"]));
    expect(overview.perDay).toHaveLength(14);
    expect(overview.perDay.at(-1).signups).toBeGreaterThanOrEqual(3);
    expect(overview.newestUsers.map((u) => u.email)).toContain(adminEmail);
    const text = JSON.stringify(overview);
    expect(text).not.toMatch(/passwordHash|ipHash|keyHash/);
  });
});

describe("GET /api/auth/me", () => {
  it("says isAdmin only for an admin", async () => {
    expect((await (await asUser(admin, ME)).json()).user.isAdmin).toBe(true);
    expect((await (await asUser(someoneElse, ME)).json()).user.isAdmin).toBe(false);
  });
});
