import { NextRequest } from "next/server";
import { SignJWT } from "jose";
import { describe, expect, it, vi } from "vitest";

const { secret } = vi.hoisted(() => ({
  secret: "test-secret-that-is-at-least-32-characters",
}));

vi.mock("@/lib/env", () => ({
  getEnv: () => ({ JWT_SECRET: secret, NEXT_PUBLIC_BASE_URL: "http://localhost:3000" }),
}));

// /preview/<code>: the database lookup is faked; only "known" exists.
vi.mock("@/lib/preview", () => ({ previewExists: async (code) => code === "known" }));

const { config, proxy } = await import("../proxy.js");
const key = new TextEncoder().encode(secret);

function request(cookie) {
  return new NextRequest("https://comets.test/dashboard", {
    headers: cookie ? { cookie } : undefined,
  });
}

async function createToken(subject = "user-123") {
  return new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(subject)
    .setIssuedAt()
    .setExpirationTime("5m")
    .sign(key);
}

describe("dashboard proxy", () => {
  it("only matches the home page, dashboard pages, API routes and blog posts", () => {
    expect(config.matcher).toEqual(["/", "/dashboard/:path*", "/api/:path*", "/blog/:slug", "/preview/:code"]);
  });

  it.each([undefined, "token=invalid-token"])(
    "redirects when the token is missing or invalid (%s)",
    async (cookie) => {
      const response = await proxy(request(cookie));

      expect(response.status).toBe(307);
      expect(response.headers.get("location")).toBe("https://comets.test/login");
    },
  );

  it("allows a valid token", async () => {
    const token = await createToken();
    const response = await proxy(request(`token=${token}`));

    expect(response.headers.get("x-middleware-next")).toBe("1");
  });

  it("redirects a validly signed token without a subject", async () => {
    const token = await createToken("");
    const response = await proxy(request(`token=${token}`));

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("https://comets.test/login");
  });
});

// CSRF: API writes carrying the login cookie must come from our own site.
describe("proxy API origin check", () => {
  function apiRequest({ method = "POST", origin, site, cookie = "token=abc", auth } = {}) {
    const headers = { host: "comets.test" };
    if (cookie) headers.cookie = cookie;
    if (origin) headers.origin = origin;
    if (site) headers["sec-fetch-site"] = site;
    if (auth) headers.authorization = auth;
    return new NextRequest("https://comets.test/api/links", { method, headers });
  }

  it("lets same-site writes through", async () => {
    const res = await proxy(apiRequest({ origin: "https://comets.test" }));
    expect(res.status).toBe(200);
  });

  it("blocks writes from another site", async () => {
    const res = await proxy(apiRequest({ origin: "https://evil.example" }));
    expect(res.status).toBe(403);
    expect((await res.json()).error.code).toBe("FORBIDDEN");
  });

  it("blocks a null Origin and cross-site Sec-Fetch-Site", async () => {
    expect((await proxy(apiRequest({ origin: "null" }))).status).toBe(403);
    expect((await proxy(apiRequest({ site: "cross-site" }))).status).toBe(403);
  });

  it("ignores reads, API-key calls and requests without the cookie", async () => {
    expect((await proxy(apiRequest({ method: "GET", origin: "https://evil.example" }))).status).toBe(200);
    expect((await proxy(apiRequest({ origin: "https://evil.example", auth: "Bearer k" }))).status).toBe(200);
    expect((await proxy(apiRequest({ origin: "https://evil.example", cookie: null }))).status).toBe(200);
  });
});

describe("proxy blog posts", () => {
  const open = (path) => proxy(new NextRequest(`https://comets.test${path}`));

  it("lets known posts through", async () => {
    const response = await open("/blog/how-to-shorten-a-url");
    expect(response.headers.get("x-middleware-rewrite")).toBeNull();
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });

  it("sends unknown posts to a path no route matches, so the 404 page answers 404", async () => {
    const response = await open("/blog/no-such-post");
    expect(response.headers.get("x-middleware-rewrite")).toBe("https://comets.test/_missing/blog-post");
  });
});

describe("proxy on a custom domain", () => {
  const onHost = (hostname, path) =>
    proxy(new NextRequest(`https://${hostname}${path}`, { headers: { host: hostname } }));

  it("sends the home page of a custom domain to the main site", async () => {
    const response = await onHost("go.brand.test", "/");
    expect(response.status).toBe(307);
    expect(new URL(response.headers.get("location")).host).not.toBe("go.brand.test");
  });

  it("keeps the dashboard on the main site", async () => {
    const response = await onHost("go.brand.test", "/dashboard/links?page=2");
    expect(response.status).toBe(307);
    const location = new URL(response.headers.get("location"));
    expect(location.host).not.toBe("go.brand.test");
    expect(`${location.pathname}${location.search}`).toBe("/dashboard/links?page=2");
  });

  it("leaves the main site's home page alone", async () => {
    const response = await onHost("localhost:3000", "/");
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });
});

describe("proxy preview pages", () => {
  const open = (path) => proxy(new NextRequest(`https://comets.test${path}`));

  it("lets a known code through", async () => {
    const response = await open("/preview/known");
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });

  it("answers a real 404 for an unknown or broken code", async () => {
    for (const path of ["/preview/nope", "/preview/%E0%A4%A"]) {
      const response = await open(path);
      expect(response.headers.get("x-middleware-rewrite")).toBe("https://comets.test/_missing/preview");
    }
  });
});
