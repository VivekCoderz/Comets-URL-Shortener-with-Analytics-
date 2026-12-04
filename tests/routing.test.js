import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

// Smart routing (lib/routing.js): rules, A/B split, start time, fallback URL,
// the redirect that uses them and PUT/GET /api/links/[id]/routing.

const cookieJar = new Map();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name) => (cookieJar.has(name) ? { name, value: cookieJar.get(name) } : undefined),
    set: (name, value) => cookieJar.set(name, value),
    delete: (name) => cookieJar.delete(name),
  }),
  headers: async () => new Headers(),
}));

// Outside a real request, connection() and after() don't work; we keep the
// click events the redirect would push, to check the variant label.
const pushed = [];
vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal()),
  connection: async () => {},
  after: (fn) => pushed.push(fn),
}));
vi.mock("@/lib/clicks", async (importOriginal) => ({
  ...(await importOriginal()),
  pushClickEvent: async () => {},
}));

const { connectDB } = await import("@/lib/db");
const { getRedis } = await import("@/lib/redis");
const { createToken, AUTH_COOKIE } = await import("@/lib/auth");
const { buildClickEvent } = await import("@/lib/clickEvent");
const { compactRouting, pickDestination, routingSchema, notLiveYet } = await import("@/lib/routing");
const { UserModel } = await import("@/models/User");
const { LinkModel } = await import("@/models/Link");
const { GET: REDIRECT } = await import("@/app/[code]/route");
const { GET: READ, PUT } = await import("@/app/api/links/[id]/routing/route");

const tag = randomUUID().slice(0, 8);
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1";
const WINDOWS = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36";
let owner, stranger;
const codes = [];

const link = (routing) => ({ url: "https://example.com/main", routing: compactRouting(routing) });
const visitor = (extra) => ({ device: "desktop", os: "Windows", country: "IN", ...extra });

describe("pickDestination", () => {
  const routing = routingSchema.parse({
    rules: [
      { type: "os", values: ["iOS"], url: "https://apps.apple.com/app/x" },
      { type: "country", values: ["us", "GB"], url: "https://example.com/en" },
      { type: "device", values: ["mobile"], url: "https://example.com/m" },
    ],
    variants: [
      { url: "https://example.com/a", weight: 70 },
      { url: "https://example.com/b", weight: 30 },
    ],
  });

  it("uses the first matching rule", () => {
    expect(pickDestination(link(routing), visitor({ os: "iOS", device: "mobile" })).url).toBe("https://apps.apple.com/app/x");
    expect(pickDestination(link(routing), visitor({ country: "US" })).url).toBe("https://example.com/en");
    expect(pickDestination(link(routing), visitor({ device: "mobile", os: "Android" })).url).toBe("https://example.com/m");
  });

  it("splits everyone else by weight and labels the variant", () => {
    expect(pickDestination(link(routing), visitor(), 0.1)).toMatchObject({ url: "https://example.com/a", variant: "A" });
    expect(pickDestination(link(routing), visitor(), 0.69)).toMatchObject({ variant: "A" });
    expect(pickDestination(link(routing), visitor(), 0.71)).toMatchObject({ url: "https://example.com/b", variant: "B" });
  });

  it("gives roughly the right split over many visitors", () => {
    let a = 0;
    for (let i = 0; i < 1000; i += 1) if (pickDestination(link(routing), visitor(), i / 1000).variant === "A") a += 1;
    expect(a).toBe(700);
  });

  it("keeps the main URL when routing is off", () => {
    expect(pickDestination(link(routingSchema.parse({})), visitor())).toEqual({ url: "https://example.com/main", variant: null, rule: null });
    expect(compactRouting(routingSchema.parse({}))).toBeNull();
  });

  it("knows when a link isn't live yet", () => {
    const later = link(routingSchema.parse({ activatesAt: new Date(Date.now() + 60_000).toISOString() }));
    expect(notLiveYet(later)).toBe(true);
    expect(notLiveYet(later, Date.now() + 120_000)).toBe(false);
  });
});

describe("routingSchema", () => {
  const issue = (body) => routingSchema.safeParse(body).error?.issues[0]?.message;

  it("checks every rule and variant", () => {
    expect(issue({ rules: [{ type: "os", values: ["Symbian"], url: "https://example.com" }] })).toContain("isn't a os");
    expect(issue({ rules: [{ type: "country", values: ["India"], url: "https://example.com" }] })).toContain("2-letter");
    expect(issue({ rules: [{ type: "device", values: ["mobile"], url: "javascript:alert(1)" }] })).toBeTruthy();
    expect(issue({ variants: [{ url: "https://example.com", weight: 50 }] })).toContain("at least 2");
    expect(issue({ variants: [{ url: "https://example.com", weight: 0 }, { url: "https://example.org", weight: 5 }] })).toBeTruthy();
    expect(issue({ activatesAt: "tomorrow" })).toContain("timezone");
  });
});

describe("buildClickEvent", () => {
  it("adds the variant only when there is one", () => {
    const request = new Request("http://localhost:3000/x");
    expect(buildClickEvent(request, { id: "1" }, { variant: "B" }).variant).toBe("B");
    expect(buildClickEvent(request, { id: "1" })).not.toHaveProperty("variant");
  });
});

describe("redirect and API", () => {
  beforeAll(async () => {
    await connectDB();
    owner = await UserModel.create({ email: `rt-${tag}@comets-test.dev`, name: "Owner", passwordHash: "x" });
    stranger = await UserModel.create({ email: `rt2-${tag}@comets-test.dev`, name: "Other", passwordHash: "x" });
  });

  afterAll(async () => {
    await LinkModel.deleteMany({ code: { $in: codes } });
    await UserModel.deleteMany({ _id: { $in: [owner._id, stranger._id] } });
    await getRedis().del(...codes.flatMap((code) => [`link:${code}`, `link:hits:${code}`]));
  });

  async function makeLink(extra = {}) {
    const code = `rt${tag}${codes.length}`;
    codes.push(code);
    return LinkModel.create({ userId: owner._id, code, longUrl: `https://example.com/main/${code}`, createdVia: "dashboard", ...extra });
  }

  const open = (code, ua = WINDOWS) =>
    REDIRECT(new Request(`http://localhost:3000/${code}`, { headers: { "user-agent": ua, "x-vercel-ip-country": "IN" } }), {
      params: Promise.resolve({ code }),
    });

  const put = (id, body) =>
    PUT(new Request(`http://localhost:3000/api/links/${id}/routing`, { method: "PUT", body: JSON.stringify(body) }), {
      params: Promise.resolve({ id: String(id) }),
    });

  it("saves routing and the next click follows it (cache dropped)", async () => {
    const doc = await makeLink();
    expect((await open(doc.code, IPHONE)).headers.get("location")).toBe(`https://example.com/main/${doc.code}`); // cached now

    cookieJar.set(AUTH_COOKIE, await createToken(owner._id));
    const res = await put(doc._id, { rules: [{ type: "os", values: ["iOS"], url: "https://apps.apple.com/app/x" }] });
    expect(res.status).toBe(200);

    expect((await open(doc.code, IPHONE)).headers.get("location")).toBe("https://apps.apple.com/app/x");
    expect((await open(doc.code, WINDOWS)).headers.get("location")).toBe(`https://example.com/main/${doc.code}`);
  });

  it("records the A/B variant on the click", async () => {
    const doc = await makeLink();
    cookieJar.set(AUTH_COOKIE, await createToken(owner._id));
    await put(doc._id, { variants: [{ url: "https://example.com/a", weight: 1 }, { url: "https://example.com/b", weight: 1 }] });
    pushed.length = 0;
    const location = (await open(doc.code)).headers.get("location");
    expect(["https://example.com/a", "https://example.com/b"]).toContain(location);
    expect(pushed).toHaveLength(1);

    const body = await (await READ(new Request("http://x"), { params: Promise.resolve({ id: String(doc._id) }) })).json();
    expect(body.routing.variants).toHaveLength(2);
    expect(body.variantClicks).toEqual([]);
  });

  it("sends visitors to the fallback once expired, or to the not-live page before the start", async () => {
    const expired = await makeLink({
      expiresAt: new Date(Date.now() - 1000),
      routing: { fallbackUrl: "https://example.com/next-event" },
    });
    expect((await open(expired.code)).headers.get("location")).toBe("https://example.com/next-event");

    const later = await makeLink({ routing: { activatesAt: new Date(Date.now() + 3_600_000) } });
    expect((await open(later.code)).headers.get("location")).toBe("http://localhost:3000/link-scheduled");

    const disabled = await makeLink({ isActive: false, routing: { fallbackUrl: "https://example.com/next-event" } });
    expect((await open(disabled.code)).headers.get("location")).toBe("http://localhost:3000/expired");
  });

  it("refuses unsafe URLs and other people's links", async () => {
    const doc = await makeLink();
    cookieJar.set(AUTH_COOKIE, await createToken(owner._id));
    // Another shortener is on the block list (lib/safeBrowsing.js): refused, nothing saved.
    const blocked = await put(doc._id, { fallbackUrl: "https://bit.ly/abc" });
    expect([400, 422]).toContain(blocked.status);
    expect((await LinkModel.findById(doc._id)).routing.fallbackUrl).toBeNull();

    cookieJar.set(AUTH_COOKIE, await createToken(stranger._id));
    expect((await put(doc._id, {})).status).toBe(404);
    cookieJar.clear();
    expect((await put(doc._id, {})).status).toBe(401);
  });
});
