import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  after: vi.fn(),
  connection: vi.fn(),
  getCachedLink: vi.fn(),
  getLinkHits: vi.fn(),
  incrementLinkHits: vi.fn(),
  cacheMissingLink: vi.fn(),
  cacheRedirectLink: vi.fn(),
  connectDB: vi.fn(),
  pushClickEvent: vi.fn(),
}));

vi.mock("next/server", async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, after: mocks.after, connection: mocks.connection };
});

vi.mock("@/lib/db", () => ({ connectDB: mocks.connectDB }));
vi.mock("@/lib/clicks", () => ({ pushClickEvent: mocks.pushClickEvent }));
vi.mock("@/lib/linkCache", () => ({
  MISSING_LINK: "__none__",
  cacheMissingLink: mocks.cacheMissingLink,
  cacheRedirectLink: mocks.cacheRedirectLink,
  getCachedLink: mocks.getCachedLink,
  getLinkHits: mocks.getLinkHits,
  incrementLinkHits: mocks.incrementLinkHits,
}));

const { GET } = await import("@/app/[code]/route");

function request(accept, userAgent = "Mozilla/5.0") {
  const headers = { "user-agent": userAgent };
  if (accept) headers.accept = accept;
  return new Request("http://localhost:3000/short-code", { headers });
}

function context() {
  return { params: Promise.resolve({ code: "short-code" }) };
}

describe("GET /[code]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "info").mockImplementation(() => {});
    mocks.connection.mockResolvedValue(undefined);
    mocks.getLinkHits.mockResolvedValue(0);
    mocks.getCachedLink.mockResolvedValue({
      id: "link-id",
      userId: null,
      url: "https://example.com/destination",
      active: true,
      expiresAt: null,
      maxClicks: null,
      hasPassword: false,
    });
  });

  it("returns a 410 JSON error to API clients when the link is expired", async () => {
    mocks.getCachedLink.mockResolvedValueOnce({
      id: "link-id",
      userId: null,
      url: "https://example.com/destination",
      active: true,
      expiresAt: new Date(Date.now() - 1_000).toISOString(),
      maxClicks: null,
      hasPassword: false,
    });

    const response = await GET(request("application/json"), context());

    expect(response.status).toBe(410);
    expect(await response.json()).toEqual({
      error: { code: "LINK_EXPIRED", message: "This link has expired." },
    });
  });

  it("redirects browser requests for expired links to the expired page", async () => {
    mocks.getCachedLink.mockResolvedValueOnce({
      id: "link-id",
      userId: null,
      url: "https://example.com/destination",
      active: true,
      expiresAt: new Date(Date.now() - 1_000).toISOString(),
      maxClicks: null,
      hasPassword: false,
    });

    const response = await GET(request("text/html"), context());

    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe("http://localhost:3000/expired");
  });

  it("returns a 410 JSON error when the atomic click count exceeds the limit", async () => {
    mocks.getCachedLink.mockResolvedValueOnce({
      id: "link-id",
      userId: null,
      url: "https://example.com/destination",
      active: true,
      expiresAt: null,
      maxClicks: 10,
      hasPassword: false,
    });
    mocks.incrementLinkHits.mockResolvedValueOnce(11);

    const response = await GET(request("application/json"), context());

    expect(response.status).toBe(410);
    expect(await response.json()).toEqual({
      error: { code: "LINK_EXPIRED", message: "This link has expired." },
    });
  });

  it("checks a bot's current click count without incrementing it", async () => {
    mocks.getCachedLink.mockResolvedValueOnce({
      id: "link-id",
      userId: null,
      url: "https://example.com/destination",
      active: true,
      expiresAt: null,
      maxClicks: 10,
      hasPassword: false,
    });
    mocks.getLinkHits.mockResolvedValueOnce(10);

    const response = await GET(request("application/json", "Googlebot"), context());

    expect(response.status).toBe(410);
    expect(await response.json()).toEqual({
      error: { code: "LINK_EXPIRED", message: "This link has expired." },
    });
    expect(mocks.getLinkHits).toHaveBeenCalledWith("short-code", null);
    expect(mocks.incrementLinkHits).not.toHaveBeenCalled();
  });

  it("lets a visitor through when Redis cannot count the click", async () => {
    mocks.getCachedLink.mockResolvedValueOnce({
      id: "link-id",
      userId: null,
      url: "https://example.com/destination",
      active: true,
      expiresAt: null,
      maxClicks: 10,
      hasPassword: false,
    });
    mocks.incrementLinkHits.mockResolvedValueOnce(null);

    const response = await GET(request(), context());

    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe("https://example.com/destination");
  });

  it("records QR redirects separately from normal link clicks", async () => {
    const qrResponse = await GET(
      new Request("http://localhost:3000/short-code?src=qr"),
      context(),
    );
    const [qrCallback] = mocks.after.mock.calls[0];
    await qrCallback();

    const linkResponse = await GET(
      new Request("http://localhost:3000/short-code"),
      context(),
    );
    const [linkCallback] = mocks.after.mock.calls[1];
    await linkCallback();

    expect(qrResponse.headers.get("location")).toBe("https://example.com/destination");
    expect(linkResponse.headers.get("location")).toBe("https://example.com/destination");
    expect(mocks.pushClickEvent).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ source: "qr" }),
    );
    expect(mocks.pushClickEvent).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ source: "link" }),
    );
  });

  it("allows exactly maxClicks redirects across concurrent requests", async () => {
    let hits = 0;
    mocks.getCachedLink.mockResolvedValue({
      id: "link-id",
      userId: null,
      url: "https://example.com/destination",
      active: true,
      expiresAt: null,
      maxClicks: 10,
      hasPassword: false,
    });
    mocks.incrementLinkHits.mockImplementation(async () => ++hits);

    const responses = await Promise.all(
      Array.from({ length: 20 }, () => GET(request(), context())),
    );
    const destinationRedirects = responses.filter(
      (response) => response.headers.get("location") === "https://example.com/destination",
    );
    const expiredPageRedirects = responses.filter(
      (response) => response.headers.get("location") === "http://localhost:3000/expired",
    );

    expect(mocks.incrementLinkHits).toHaveBeenCalledTimes(20);
    expect(destinationRedirects).toHaveLength(10);
    expect(expiredPageRedirects).toHaveLength(10);
  });
});

// SEO: search engines must see the real status of a dead link, not a 302 to
// a page that answers 200. People still get the redirect to the friendly page.
describe("GET /[code] status codes for bots", () => {
  const GOOGLEBOT = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";
  const BROWSER = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0";
  const base = {
    id: "link-id",
    userId: null,
    url: "https://example.com/destination",
    active: true,
    expiresAt: null,
    maxClicks: null,
    hasPassword: false,
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "info").mockImplementation(() => {});
    mocks.connection.mockResolvedValue(undefined);
  });

  const cases = [
    ["an unknown code", "__none__", 404, "http://localhost:3000/link-not-found"],
    ["an expired link", { ...base, expiresAt: new Date(Date.now() - 1_000).toISOString() }, 410, "http://localhost:3000/expired"],
    ["a turned-off link", { ...base, active: false }, 410, "http://localhost:3000/expired"],
    ["an unsafe link", { ...base, unsafe: true }, 403, "http://localhost:3000/unsafe"],
    [
      "a link that is not live yet",
      { ...base, routing: { activatesAt: new Date(Date.now() + 60_000).toISOString() } },
      404,
      "http://localhost:3000/link-scheduled",
    ],
  ];

  for (const [what, cached, botStatus, visitorPage] of cases) {
    it(`answers ${botStatus} to a bot for ${what}, and still redirects people`, async () => {
      mocks.getCachedLink.mockResolvedValue(cached);

      const bot = await GET(request("text/html", GOOGLEBOT), context());
      expect(bot.status).toBe(botStatus);
      expect(bot.headers.get("location")).toBeNull();
      expect(bot.headers.get("x-robots-tag")).toBe("noindex");

      const person = await GET(request("text/html", BROWSER), context());
      expect(person.status).toBe(302);
      expect(person.headers.get("location")).toBe(visitorPage);
    });
  }

  it("still redirects bots to working links", async () => {
    mocks.getCachedLink.mockResolvedValue(base);
    const bot = await GET(request("text/html", GOOGLEBOT), context());
    expect(bot.status).toBe(302);
    expect(bot.headers.get("location")).toBe("https://example.com/destination");
  });
});
