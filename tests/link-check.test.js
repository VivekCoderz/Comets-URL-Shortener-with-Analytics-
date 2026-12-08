import { randomUUID } from "node:crypto";
import http from "node:http";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

// Broken-link checker (lib/linkCheck.js) and POST /api/links/[id]/check.
// The main point is SSRF safety: the checker must never reach a private,
// local or cloud-metadata address, not even through a redirect or DNS.
//
// A few tests need a real server, so they start one on 127.0.0.1. Production
// code would refuse that address (correctly). The tests pass checkLink's
// explicit `testOnly` option, which the app never uses, to:
//   - pretend "site-under-test.example" resolves to 127.0.0.1,
//   - allow exactly 127.0.0.1 (every other address still goes through the
//     real isPublicIp check),
//   - allow the server's random port.

const cookieJar = new Map();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name) => (cookieJar.has(name) ? { name, value: cookieJar.get(name) } : undefined),
    set: (name, value) => cookieJar.set(name, value),
    delete: (name) => cookieJar.delete(name),
  }),
  headers: async () => new Headers(),
}));

const { checkLink, CHECK_USER_AGENT, CHECKS_PER_MINUTE, MAX_REDIRECTS } = await import("@/lib/linkCheck");
const { isPublicIp } = await import("@/lib/urlRules");
const { connectDB } = await import("@/lib/db");
const { getRedis } = await import("@/lib/redis");
const { createToken, AUTH_COOKIE } = await import("@/lib/auth");
const { UserModel } = await import("@/models/User");
const { LinkModel } = await import("@/models/Link");
const { POST: CHECK } = await import("@/app/api/links/[id]/check/route");

// ---- A fake DNS for the tests --------------------------------------------------
// Names we control → addresses. Anything else: "not found".
const FAKE_DNS = {
  "site-under-test.example": ["127.0.0.1"],
  "rebind.example": ["10.0.0.9"], // a name that points into a private network
  "mixed.example": ["93.184.215.14", "192.168.1.5"], // one public, one private answer
  "metadata.example": ["169.254.169.254"],
  "v6-loopback.example": ["::1"],
  "v6-mapped.example": ["::ffff:127.0.0.1"],
};

function fakeResolve(hostname, options, callback) {
  const list = FAKE_DNS[hostname];
  setImmediate(() => {
    if (!list) return callback(Object.assign(new Error("not found"), { code: "ENOTFOUND" }));
    callback(
      null,
      list.map((address) => ({ address, family: address.includes(":") ? 6 : 4 })),
    );
  });
}

// ---- Units: which addresses count as public -------------------------------------
describe("isPublicIp", () => {
  it.each(["8.8.8.8", "93.184.215.14", "2606:4700:4700::1111", "2a00:1450:4001:80b::200e"])("allows %s", (ip) => {
    expect(isPublicIp(ip)).toBe(true);
  });

  it.each([
    "127.0.0.1",
    "10.1.2.3",
    "172.16.0.1",
    "192.168.0.1",
    "169.254.169.254", // cloud metadata
    "100.64.0.1", // carrier-grade NAT
    "0.0.0.0",
    "224.0.0.1", // multicast
    "255.255.255.255",
    "192.0.2.10", // documentation
    "198.18.0.1", // benchmarking
    "::",
    "::1",
    "[::1]",
    "::ffff:127.0.0.1",
    "::ffff:7f00:1",
    "::ffff:0:127.0.0.1",
    "::127.0.0.1",
    "64:ff9b::10.0.0.1",
    "2002:c0a8:0101::1", // 6to4 around 192.168.1.1
    "fe80::1",
    "fe80::1%eth0",
    "fc00::1",
    "fd12:3456::1",
    "ff02::1",
    "2001:db8::1",
    "2001:0:4136:e378::1", // Teredo
    "not-an-ip",
    "",
  ])("refuses %s", (ip) => {
    expect(isPublicIp(ip)).toBe(false);
  });
});

// ---- checkLink refuses before any network use ------------------------------------
describe("checkLink refuses private and odd targets", () => {
  it.each([
    "http://169.254.169.254/latest/meta-data/",
    "http://127.0.0.1/",
    "http://localhost/",
    "http://[::1]/",
    "http://[::ffff:127.0.0.1]/",
    "http://2130706433/", // 127.0.0.1 written as one decimal number
    "http://0x7f000001/", // 127.0.0.1 in hex
    "http://0x7f.1/",
    "http://017700000001/", // octal
    "http://10.0.0.1/",
    "http://[fe80::1]/",
    "ftp://example.com/file",
    "http://someone@example.com/", // user name before the host
  ])("refuses %s", async (url) => {
    const result = await checkLink(url, { testOnly: { resolve: fakeResolve } });
    expect(result.ok).toBe(false);
    expect(result.status).toBeNull();
    expect(result.error).toMatch(/^Not checked/);
  });

  it("only checks ports 80 and 443", async () => {
    for (const url of ["http://example.com:8080/", "https://example.com:22/", "http://example.com:6379/"]) {
      const result = await checkLink(url, { testOnly: { resolve: fakeResolve } });
      expect(result.error).toBe("Not checked: only ports 80 and 443 can be checked");
    }
  });

  it.each(["rebind.example", "mixed.example", "metadata.example", "v6-loopback.example", "v6-mapped.example"])(
    "refuses a public-looking name that resolves to a private address (%s)",
    async (host) => {
      // Production IP check (no isAllowedIp override): only the DNS is fake.
      const result = await checkLink(`http://${host}/`, { testOnly: { resolve: fakeResolve } });
      expect(result.ok).toBe(false);
      expect(result.error).toBe("Not checked: the address is private or local");
    },
  );

  it("reports a name that does not exist", async () => {
    const result = await checkLink("https://no-such-host.example/", { testOnly: { resolve: fakeResolve } });
    expect(result.error).toBe("Could not find the server (DNS)");
  });
});

// ---- checkLink against a real local server ---------------------------------------
describe("checkLink with a local test server", () => {
  let server;
  let port;
  const seen = []; // every request the server got: { method, path, userAgent }

  beforeAll(async () => {
    server = http.createServer((req, res) => {
      seen.push({ method: req.method, path: req.url, userAgent: req.headers["user-agent"] });
      const here = `http://site-under-test.example:${port}`;
      const go = (location) => res.writeHead(302, { location }).end();
      const chain = /^\/chain\/(\d+)$/.exec(req.url);

      if (req.url === "/ok") return res.writeHead(200).end("hello");
      if (req.url === "/missing") return res.writeHead(404).end("nope");
      if (req.url === "/no-head") {
        if (req.method === "HEAD") return res.writeHead(405).end();
        return res.writeHead(200).end("x".repeat(500_000)); // a big body we must not read
      }
      if (chain) {
        const left = Number(chain[1]);
        return left === 0 ? res.writeHead(200).end() : go(`/chain/${left - 1}`); // relative redirect
      }
      if (req.url === "/loop") return go("/loop");
      if (req.url === "/to-ip") return go(`http://127.0.0.1:${port}/ok`);
      if (req.url === "/to-metadata") return go("http://169.254.169.254/latest/meta-data/");
      if (req.url === "/to-rebind") return go(`http://rebind.example:${port}/ok`);
      if (req.url === "/to-ftp") return go("ftp://example.com/");
      if (req.url === "/to-ok") return go(`${here}/ok`);
      if (req.url === "/slow") return; // never answers
      res.writeHead(500).end();
    });
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    port = server.address().port;
  });

  afterAll(async () => {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  });

  // The explicit test-only override: 127.0.0.1 allowed, every other address
  // still judged by the real isPublicIp.
  const testOnly = () => ({
    resolve: fakeResolve,
    isAllowedIp: (ip) => ip === "127.0.0.1" || isPublicIp(ip),
    allowedPorts: [port],
  });
  const check = (path, extra = {}) =>
    checkLink(`http://site-under-test.example:${port}${path}`, { testOnly: testOnly(), ...extra });

  it("reports a working link, with HEAD and our User-Agent", async () => {
    seen.length = 0;
    const result = await check("/ok");
    expect(result).toMatchObject({ ok: true, status: 200, redirects: 0, finalUrl: `http://site-under-test.example:${port}/ok` });
    expect(result.error).toBeUndefined();
    expect(typeof result.ms).toBe("number");
    expect(Number.isNaN(Date.parse(result.checkedAt))).toBe(false);
    expect(seen).toEqual([{ method: "HEAD", path: "/ok", userAgent: CHECK_USER_AGENT }]);
  });

  it("reports a broken link (404)", async () => {
    const result = await check("/missing");
    expect(result).toMatchObject({ ok: false, status: 404 });
    expect(result.error).toBeUndefined();
  });

  it("falls back to GET when HEAD is refused (405)", async () => {
    seen.length = 0;
    const result = await check("/no-head");
    expect(result).toMatchObject({ ok: true, status: 200 });
    expect(seen.map((r) => r.method)).toEqual(["HEAD", "GET"]);
  });

  it(`follows up to ${MAX_REDIRECTS} redirects and reports where they end`, async () => {
    const result = await check(`/chain/${MAX_REDIRECTS}`);
    expect(result).toMatchObject({ ok: true, status: 200, redirects: MAX_REDIRECTS });
    expect(result.finalUrl).toBe(`http://site-under-test.example:${port}/chain/0`);
  });

  it("stops after too many redirects", async () => {
    const result = await check(`/chain/${MAX_REDIRECTS + 1}`);
    expect(result.ok).toBe(false);
    expect(result.error).toBe(`Too many redirects (more than ${MAX_REDIRECTS})`);
    const loop = await check("/loop");
    expect(loop.error).toMatch(/Too many redirects/);
  });

  it("blocks a redirect to a private IP, the metadata address, or a name that resolves privately", async () => {
    seen.length = 0;
    for (const path of ["/to-ip", "/to-metadata", "/to-rebind", "/to-ftp"]) {
      const result = await check(path);
      expect(result.ok).toBe(false);
      expect(result.status).toBeNull();
      expect(result.error).toMatch(/^Not checked/);
    }
    // The server only saw the first hop of each, never the blocked target.
    expect(seen.map((r) => r.path)).toEqual(["/to-ip", "/to-metadata", "/to-rebind", "/to-ftp"]);
  });

  it("follows a redirect to an allowed address", async () => {
    const result = await check("/to-ok");
    expect(result).toMatchObject({ ok: true, status: 200, redirects: 1 });
  });

  it("gives up after the timeout", async () => {
    const started = Date.now();
    const result = await check("/slow", { timeoutMs: 300 });
    expect(Date.now() - started).toBeLessThan(3000);
    expect(result).toMatchObject({ ok: false, status: null, error: "Timed out after 0.3 seconds" });
  });

  it("without the test override, the same local server is refused", async () => {
    const result = await checkLink(`http://site-under-test.example/ok`, { testOnly: { resolve: fakeResolve } });
    expect(result.error).toBe("Not checked: the address is private or local");
  });
});

// ---- POST /api/links/[id]/check ------------------------------------------------
describe("POST /api/links/[id]/check", () => {
  const tag = randomUUID().slice(0, 8);
  let owner, stranger, link;

  beforeAll(async () => {
    await connectDB();
    owner = await UserModel.create({ email: `lc-${tag}@comets-test.dev`, name: "Owner", passwordHash: `pw-${randomUUID()}` });
    stranger = await UserModel.create({ email: `lc2-${tag}@comets-test.dev`, name: "Other", passwordHash: `pw-${randomUUID()}` });
    // Saved straight into the database (the create route would refuse this
    // private address), so the check is refused at once with no network use.
    link = await LinkModel.create({ userId: owner._id, code: `lc${tag}`, longUrl: "http://10.20.30.40/inside", createdVia: "dashboard" });
  });

  afterAll(async () => {
    await LinkModel.deleteOne({ _id: link._id });
    await UserModel.deleteMany({ _id: { $in: [owner._id, stranger._id] } });
    await getRedis().del(`rl:linkcheck:${owner._id}`, `rl:linkcheck:${stranger._id}`);
  });

  const post = (id) =>
    CHECK(new Request(`http://localhost:3000/api/links/${id}/check`, { method: "POST" }), {
      params: Promise.resolve({ id: String(id) }),
    });

  it("needs a login", async () => {
    cookieJar.clear();
    expect((await post(link._id)).status).toBe(401);
  });

  it("answers 404 for someone else's link and for bad ids", async () => {
    cookieJar.set(AUTH_COOKIE, await createToken(stranger._id));
    const res = await post(link._id);
    expect(res.status).toBe(404);
    expect((await res.json()).error.code).toBe("NOT_FOUND");
    expect((await post("not-an-id")).status).toBe(404);
    expect((await LinkModel.findById(link._id).lean()).health?.checkedAt).toBeUndefined();
  });

  it("checks the owner's link, refuses the private address and saves the result", async () => {
    cookieJar.set(AUTH_COOKIE, await createToken(owner._id));
    const res = await post(link._id);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({ ok: false, status: null, redirects: 0 });
    expect(body.error).toMatch(/^Not checked/);

    const saved = (await LinkModel.findById(link._id).lean()).health;
    expect(saved).toMatchObject({ ok: false, status: null, error: body.error });
    expect(saved.checkedAt).toBeInstanceOf(Date);

    // Link Guardian lists links whose last check failed.
    const { guardianOverview } = await import("@/lib/guardian");
    const { broken } = await guardianOverview(owner._id);
    expect(broken).toEqual([
      expect.objectContaining({ id: String(link._id), code: link.code, health: expect.objectContaining({ ok: false, error: body.error }) }),
    ]);
  });

  it(`allows ${CHECKS_PER_MINUTE} checks a minute, then 429 with Retry-After`, async () => {
    cookieJar.set(AUTH_COOKIE, await createToken(owner._id));
    await getRedis().del(`rl:linkcheck:${owner._id}`);
    for (let i = 0; i < CHECKS_PER_MINUTE; i += 1) {
      expect((await post(link._id)).status).toBe(200);
    }
    const blocked = await post(link._id);
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get("retry-after"))).toBeGreaterThan(0);
    expect((await blocked.json()).error.code).toBe("RATE_LIMITED");
  });

  // Runs last: after this the link points to a real public site.
  it("forgets the last check when the destination changes", async () => {
    expect((await LinkModel.findById(link._id).lean()).health?.ok).toBe(false);
    cookieJar.set(AUTH_COOKIE, await createToken(owner._id));
    const { PATCH } = await import("@/app/api/links/[id]/route");
    const res = await PATCH(
      new Request(`http://localhost:3000/api/links/${link._id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ longUrl: `https://example.com/fixed/${tag}` }),
      }),
      { params: Promise.resolve({ id: String(link._id) }) },
    );
    expect(res.status).toBe(200);
    const saved = await LinkModel.findById(link._id).lean();
    expect(saved.longUrl).toBe(`https://example.com/fixed/${tag}`);
    expect(saved.health).toBeUndefined();

    // Link Guardian no longer lists it as broken.
    const { guardianOverview } = await import("@/lib/guardian");
    expect((await guardianOverview(owner._id)).broken).toEqual([]);
  });
});
