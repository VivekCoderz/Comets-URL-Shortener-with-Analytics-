import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { PLANS } from "@/lib/plans";

// Custom domains (lib/domains.js, app/api/domains, app/[code]/route.js).
// Real MongoDB and Redis from .env.local; Vercel is never called: the
// lib/vercelDomains.js calls are replaced with fakes below.

const cookieJar = new Map();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name) => (cookieJar.has(name) ? { name, value: cookieJar.get(name) } : undefined),
    set: (name, value) => cookieJar.set(name, value),
    delete: (name) => cookieJar.delete(name),
  }),
  headers: async () => new Headers(),
}));

vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal()),
  connection: async () => {},
  after: () => {},
}));

const vercel = vi.hoisted(() => ({
  configured: true,
  add: null, // set per test
  state: null,
  remove: null,
}));
vi.mock("@/lib/vercelDomains", async (importOriginal) => {
  const real = await importOriginal();
  return {
    ...real,
    vercelConfigured: () => vercel.configured,
    addProjectDomain: (name) => vercel.add(name),
    readDomainState: (name) => vercel.state(name),
    removeProjectDomain: (name) => vercel.remove(name),
  };
});

const { connectDB } = await import("@/lib/db");
const { getRedis } = await import("@/lib/redis");
const { createToken, AUTH_COOKIE } = await import("@/lib/auth");
const { hostnameSchema, isMainHost } = await import("@/lib/domains");
const { dnsRecordFor, VercelError } = await import("@/lib/vercelDomains");
const { UserModel } = await import("@/models/User");
const { DomainModel } = await import("@/models/Domain");
const { LinkModel } = await import("@/models/Link");
const { GET: LIST, POST: ADD } = await import("@/app/api/domains/route");
const { DELETE: REMOVE } = await import("@/app/api/domains/[id]/route");
const { POST: CHECK } = await import("@/app/api/domains/[id]/check/route");
const { POST: CREATE_LINK } = await import("@/app/api/links/route");
const { PATCH: EDIT_LINK } = await import("@/app/api/links/[id]/route");
const { GET: REDIRECT } = await import("@/app/[code]/route");

const tag = randomUUID().slice(0, 8);
const host = (name) => `${name}-${tag}.example.com`;
let pro, free, other;
const codes = [];

const json = (body) => ({
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify(body),
});
const idParams = (id) => ({ params: Promise.resolve({ id: String(id) }) });

async function loginAs(user) {
  cookieJar.set(AUTH_COOKIE, await createToken(user._id));
}

async function addDomain(hostname) {
  const res = await ADD(new Request("http://localhost:3000/api/domains", json({ hostname })));
  return { res, body: await res.json() };
}

async function openOn(hostname, code, userAgent = "Mozilla/5.0 Chrome/130") {
  return REDIRECT(
    new Request(`http://${hostname}/${code}`, { headers: { host: hostname, "user-agent": userAgent } }),
    { params: Promise.resolve({ code }) },
  );
}

async function makeLink(user, extra = {}) {
  const code = `d${tag}${codes.length}`;
  codes.push(code);
  return LinkModel.create({ userId: user._id, code, longUrl: "https://example.org/page", createdVia: "dashboard", ...extra });
}

const ACTIVE = { status: "active", verification: [], dnsRecord: { type: "CNAME", name: "go", value: "cname.vercel-dns.com" } };

beforeAll(async () => {
  await connectDB();
  const make = (name, plan) =>
    UserModel.create({ email: `domains-${name}-${tag}@comets-test.dev`, passwordHash: "x", plan });
  [pro, free, other] = await Promise.all([make("pro", "pro"), make("free", "free"), make("other", "pro")]);
});

beforeEach(() => {
  vercel.configured = true;
  vercel.add = async () => ({});
  vercel.state = async () => ({ status: "dns", verification: [], dnsRecord: { type: "CNAME", name: "go", value: "cname.vercel-dns.com" } });
  vercel.remove = async () => {};
});

afterAll(async () => {
  const ids = [pro._id, free._id, other._id];
  await DomainModel.deleteMany({ userId: { $in: ids } });
  await LinkModel.deleteMany({ userId: { $in: ids } });
  await UserModel.deleteMany({ _id: { $in: ids } });
  const keys = codes.flatMap((code) => [`link:${code}`, `link:hits:${code}`]);
  if (keys.length) await getRedis().del(...keys);
});

describe("hostnameSchema", () => {
  it.each([
    ["go.brand.com", "go.brand.com"],
    ["  GO.Brand.COM ", "go.brand.com"],
    ["https://go.brand.com/", "go.brand.com"],
    ["brand.co.in", "brand.co.in"],
    ["xn--80ak6aa92e.com", "xn--80ak6aa92e.com"],
  ])("accepts %s", (input, expected) => {
    expect(hostnameSchema.parse(input)).toBe(expected);
  });

  it.each([
    "brand",
    "go.brand.com/path",
    "-go.brand.com",
    "go_brand.com",
    "192.168.1.1",
    "localhost",
    "myapp.vercel.app",
    "cname.vercel-dns.com",
    `${"a".repeat(64)}.com`,
  ])("refuses %s", (input) => {
    expect(hostnameSchema.safeParse(input).success).toBe(false);
  });
});

describe("isMainHost", () => {
  it("treats the main site, previews and laptops as the main site", () => {
    expect(isMainHost("localhost:3000")).toBe(true);
    expect(isMainHost("cometurl-git-x.vercel.app")).toBe(true);
    expect(isMainHost(null)).toBe(true);
    expect(isMainHost("go.brand.com")).toBe(false);
  });
});

describe("dnsRecordFor", () => {
  const config = {
    recommendedCNAME: [{ rank: 1, value: "abc.vercel-dns-017.com." }, { rank: 2, value: "cname.vercel-dns.com." }],
    recommendedIPv4: [{ rank: 1, value: ["216.198.79.1", "64.29.17.1"] }],
  };

  it("gives a CNAME for a subdomain, with Vercel's first choice", () => {
    expect(dnsRecordFor("go.brand.com", "brand.com", config)).toEqual({ type: "CNAME", name: "go", value: "abc.vercel-dns-017.com" });
    expect(dnsRecordFor("a.b.brand.com", "brand.com", {})).toEqual({ type: "CNAME", name: "a.b", value: "cname.vercel-dns.com" });
  });

  it("gives an A record for the bare domain", () => {
    expect(dnsRecordFor("brand.com", "brand.com", config)).toEqual({ type: "A", name: "@", value: "216.198.79.1" });
    expect(dnsRecordFor("brand.com", "brand.com", {})).toEqual({ type: "A", name: "@", value: "76.76.21.21" });
  });
});

describe("POST /api/domains", () => {
  it("needs login", async () => {
    cookieJar.clear();
    expect((await addDomain(host("x"))).res.status).toBe(401);
  });

  it("answers 503 while the Vercel variables are not set", async () => {
    await loginAs(pro);
    vercel.configured = false;
    const { res, body } = await addDomain(host("off"));
    expect(res.status).toBe(503);
    expect(body.error.code).toBe("DOMAINS_DISABLED");
  });

  it("is Pro only", async () => {
    await loginAs(free);
    const { res, body } = await addDomain(host("free"));
    expect(res.status).toBe(403);
    expect(body.error.code).toBe("PLAN_REQUIRED");
  });

  it("adds a domain and returns the DNS record to set up", async () => {
    await loginAs(pro);
    let added = null;
    vercel.add = async (name) => {
      added = name;
      return {};
    };
    const { res, body } = await addDomain(`https://${host("go").toUpperCase()}/`);
    expect(res.status).toBe(201);
    expect(added).toBe(host("go"));
    expect(body.domain).toMatchObject({ hostname: host("go"), status: "dns", dnsRecord: { type: "CNAME", name: "go" } });
  });

  it("refuses a domain another account already has", async () => {
    await loginAs(other);
    const { res, body } = await addDomain(host("go"));
    expect(res.status).toBe(409);
    expect(body.error.code).toBe("DOMAIN_TAKEN");
  });

  it("removes the saved domain again when Vercel refuses it", async () => {
    await loginAs(pro);
    vercel.add = async () => {
      throw new VercelError("in use", { code: "domain_already_in_use", status: 409 });
    };
    const { res, body } = await addDomain(host("used"));
    expect(res.status).toBe(409);
    expect(body.error.code).toBe("DOMAIN_IN_USE");
    expect(await DomainModel.exists({ hostname: host("used") })).toBeNull();
  });

  it("answers 502 when Vercel does not answer", async () => {
    await loginAs(pro);
    vercel.add = async () => {
      throw new VercelError("timeout");
    };
    const { res, body } = await addDomain(host("down"));
    expect(res.status).toBe(502);
    expect(body.error.code).toBe("VERCEL_ERROR");
    expect(await DomainModel.exists({ hostname: host("down") })).toBeNull();
  });

  // Pro's domains in the order they are added: "go" (added above), "two",
  // "three" (later tests use "two"), then "extra-4"… up to the plan's limit.
  const proDomains = [
    "go",
    "two",
    "three",
    ...Array.from({ length: PLANS.pro.customDomains - 3 }, (_, i) => `extra-${i + 4}`),
  ];

  it(`stops at the plan's limit (${PLANS.pro.customDomains} on Pro)`, async () => {
    await loginAs(pro);
    for (const name of proDomains.slice(1)) {
      expect((await addDomain(host(name))).res.status, name).toBe(201);
    }
    const { res, body } = await addDomain(host("over"));
    expect(res.status).toBe(409);
    expect(body.error.code).toBe("DOMAIN_LIMIT_REACHED");
  });

  it("lists only your own domains", async () => {
    await loginAs(pro);
    const body = await (await LIST()).json();
    expect(body.limit).toBe(PLANS.pro.customDomains);
    expect(body.domains.map((d) => d.hostname)).toEqual(proDomains.map(host));
    await loginAs(other);
    expect((await (await LIST()).json()).domains).toEqual([]);
  });
});

describe("POST /api/domains/[id]/check", () => {
  it("saves the new status", async () => {
    await loginAs(pro);
    const domain = await DomainModel.findOne({ hostname: host("go") });
    vercel.state = async () => ACTIVE;
    const res = await CHECK(new Request("http://localhost:3000/x", { method: "POST" }), idParams(domain._id));
    expect(res.status).toBe(200);
    expect((await res.json()).domain.status).toBe("active");
    expect((await DomainModel.findById(domain._id)).status).toBe("active");
  });

  it("is a 404 for someone else's domain", async () => {
    await loginAs(other);
    const domain = await DomainModel.findOne({ hostname: host("go") });
    const res = await CHECK(new Request("http://localhost:3000/x", { method: "POST" }), idParams(domain._id));
    expect(res.status).toBe(404);
  });
});

describe("links on a custom domain", () => {
  async function createLink(body) {
    const res = await CREATE_LINK(new Request("http://localhost:3000/api/links", json(body)));
    return { res, body: await res.json() };
  }

  it("creates a link on your active domain", async () => {
    await loginAs(pro);
    const code = `d${tag}new`;
    codes.push(code);
    const { res, body } = await createLink({ longUrl: "https://example.org/a", alias: code, domain: host("go") });
    expect(res.status).toBe(201);
    expect(body.link.domain).toBe(host("go"));
    expect(body.link.shortUrl).toBe(`https://${host("go")}/${code}`);
  });

  it("refuses a domain that is not set up yet, or not yours", async () => {
    await loginAs(pro);
    expect((await createLink({ longUrl: "https://example.org/b", domain: host("two") })).body.error.code).toBe("DOMAIN_NOT_READY");
    await loginAs(other);
    expect((await createLink({ longUrl: "https://example.org/c", domain: host("go") })).body.error.code).toBe("DOMAIN_NOT_READY");
  });

  it("opens the owner's links on the custom domain", async () => {
    const link = await makeLink(pro, { domain: host("go") });
    const res = await openOn(host("go"), link.code);
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe("https://example.org/page");
  });

  it("does not open another account's link on someone's domain", async () => {
    const link = await makeLink(other);
    const res = await openOn(host("go"), link.code, "curl/8.0");
    expect(res.status).toBe(404);
  });

  it("does not open links on a domain that is not active", async () => {
    const link = await makeLink(pro);
    expect((await openOn(host("two"), link.code, "curl/8.0")).status).toBe(404);
  });

  it("moves a link to your domain and back to the main site", async () => {
    await loginAs(pro);
    const link = await makeLink(pro);
    const patch = async (domain) => {
      const res = await EDIT_LINK(
        new Request("http://localhost:3000/x", { ...json({ domain }), method: "PATCH" }),
        idParams(link._id),
      );
      return { res, body: await res.json() };
    };
    const moved = await patch(host("go").toUpperCase());
    expect(moved.res.status).toBe(200);
    expect(moved.body.link.shortUrl).toBe(`https://${host("go")}/${link.code}`);
    const back = await patch(null);
    expect(back.body.link.domain).toBeNull();
    expect((await LinkModel.findById(link._id)).domain).toBeNull();
  });

  it("refuses to move a link to a domain that is not set up or not yours", async () => {
    await loginAs(pro);
    const link = await makeLink(pro);
    const res = await EDIT_LINK(
      new Request("http://localhost:3000/x", { ...json({ domain: host("two") }), method: "PATCH" }),
      idParams(link._id),
    );
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe("DOMAIN_NOT_READY");
    expect((await LinkModel.findById(link._id)).domain).toBeNull();
  });

  it("still opens every link on the main site", async () => {
    const link = await makeLink(pro, { domain: host("go") });
    expect((await openOn("localhost:3000", link.code)).status).toBe(302);
  });
});

describe("DELETE /api/domains/[id]", () => {
  it("removes the domain from Vercel and moves its links back to the main site", async () => {
    await loginAs(pro);
    const domain = await DomainModel.findOne({ hostname: host("go") });
    const link = await makeLink(pro, { domain: host("go") });
    let removed = null;
    vercel.remove = async (name) => {
      removed = name;
    };
    const res = await REMOVE(new Request("http://localhost:3000/x", { method: "DELETE" }), idParams(domain._id));
    expect(res.status).toBe(200);
    expect(removed).toBe(host("go"));
    expect(await DomainModel.exists({ _id: domain._id })).toBeNull();
    expect((await LinkModel.findById(link._id)).domain).toBeNull();
  });

  it("is a 404 for someone else's domain", async () => {
    await loginAs(other);
    const domain = await DomainModel.findOne({ hostname: host("two") });
    const res = await REMOVE(new Request("http://localhost:3000/x", { method: "DELETE" }), idParams(domain._id));
    expect(res.status).toBe(404);
    expect(await DomainModel.exists({ _id: domain._id })).not.toBeNull();
  });
});
