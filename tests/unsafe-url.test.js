import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

// Attack tests for unsafe destinations (board task CMT-69, PRD FR-13).
// Every trick must be refused on CREATE (POST /api/links) AND on EDIT
// (PATCH /api/links/[id]), otherwise someone could create a clean link and
// then edit it into a bad one.
//
// Real MongoDB, fake cookie jar (same approach as tests/link-edit.test.js).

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
const { createToken, AUTH_COOKIE } = await import("@/lib/auth");
const { UserModel } = await import("@/models/User");
const { LinkModel } = await import("@/models/Link");
const { POST: CREATE } = await import("@/app/api/links/route");
const { PATCH } = await import("@/app/api/links/[id]/route");
const { isPrivateHost } = await import("@/lib/urlRules");

const tag = randomUUID().slice(0, 8);
const ownHost = new URL(process.env.NEXT_PUBLIC_BASE_URL ?? "http://localhost:3000").hostname;
let user;
let cleanLink;

// [description, url, expected status]
// 422 = blocklist / Safe Browsing (PRD 9.1), 400 = invalid URL.
const TRICKS = [
  ["other shortener", "https://bit.ly/abc", 422],
  ["upper case host", "https://BIT.LY/abc", 422],
  ["www. subdomain", "https://www.bit.ly/abc", 422],
  ["trailing dot", "https://bit.ly./abc", 422],
  ["any subdomain", "https://sub.bit.ly/abc", 422],
  ["tinyurl", "https://tinyurl.com/abc", 422],
  ["explicit port", "https://bit.ly:443/abc", 422],
  ["user@ before a shortener", "https://user@bit.ly/abc", 400],
  ["phishing user@ trick", "https://paypal.com@evil.example/login", 400],
  ["our own domain", `https://${ownHost}/xyz`, 400],
  ["our own domain + trailing dot", `https://${ownHost}./xyz`, 400],
  ["our own domain + port", `https://${ownHost}:8443/xyz`, 400],
  ["localhost", "http://localhost:3000/admin", 400],
  ["loopback IP", "http://127.0.0.1/", 400],
  ["loopback as a number", "http://2130706433/", 400],
  ["loopback in hex", "http://0x7f.0.0.1/", 400],
  ["home router", "http://192.168.1.1/", 400],
  ["private 10.x", "http://10.0.0.5/", 400],
  ["cloud metadata", "http://169.254.169.254/latest/meta-data/", 400],
  ["IPv6 loopback", "http://[::1]/", 400],
  ["IPv4-mapped IPv6 loopback", "http://[::ffff:127.0.0.1]/", 400],
  ["javascript: scheme", "javascript:alert(1)", 400],
  ["data: scheme", "data:text/html,<script>alert(1)</script>", 400],
  ["ftp: scheme", "ftp://x.com/file", 400],
  ["too long", `https://example.com/${"a".repeat(5000)}`, 400],
];

async function loginAs(someone) {
  cookieJar.set(AUTH_COOKIE, await createToken(someone._id));
}

async function create(longUrl) {
  const res = await CREATE(
    new Request("http://localhost:3000/api/links", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ longUrl, forceNew: true }),
    }),
  );
  return { res, body: await res.json() };
}

async function edit(id, longUrl) {
  const res = await PATCH(
    new Request(`http://localhost:3000/api/links/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ longUrl }),
    }),
    { params: Promise.resolve({ id: String(id) }) },
  );
  return { res, body: await res.json() };
}

beforeAll(async () => {
  await connectDB();
  user = await UserModel.create({
    email: `unsafe-${tag}@comets-test.dev`,
    passwordHash: "not-used-in-these-tests",
  });
  cleanLink = await LinkModel.create({
    userId: user._id,
    code: `unsafe-${tag}`,
    longUrl: "https://example.com/clean",
    createdVia: "dashboard",
  });
});

beforeEach(async () => {
  cookieJar.clear();
  await loginAs(user);
});

afterAll(async () => {
  await LinkModel.deleteMany({ userId: user?._id });
  await UserModel.deleteOne({ _id: user?._id });
});

describe("unsafe destinations are refused on create", () => {
  it.each(TRICKS)("%s → %s", async (_name, url, status) => {
    const { res, body } = await create(url);
    expect(res.status).toBe(status);
    expect(body.error.code).toBe(status === 422 ? "UNSAFE_URL" : "INVALID_URL");
  });
});

describe("unsafe destinations are refused on edit", () => {
  it.each(TRICKS)("%s → %s", async (_name, url, status) => {
    const { res } = await edit(cleanLink._id, url);
    // The edit route sends every validation problem as 400 VALIDATION_ERROR.
    expect(res.status).toBe(status);
    const after = await LinkModel.findById(cleanLink._id).lean();
    expect(after.longUrl).toBe("https://example.com/clean"); // unchanged
  });
});

describe("normal URLs still work", () => {
  it.each([
    "https://example.com/path?utm_source=whatsapp",
    "https://docs.google.com/forms/d/e/abc/viewform",
    "https://8.8.8.8/",
    "https://bitly-fans.example/not-a-shortener",
  ])("%s is accepted", async (url) => {
    const { res } = await create(url);
    expect(res.status).toBe(201);
  });

  it("public hosts are not 'private'", () => {
    expect(isPrivateHost("example.com")).toBe(false);
    expect(isPrivateHost("172.32.0.1")).toBe(false); // just outside 172.16/12
    expect(isPrivateHost("[2001:4860:4860::8888]")).toBe(false);
  });
});
