import { randomUUID } from "node:crypto";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

// Link preview (/preview/[code], lib/preview.js): status with the same rules
// as the redirect, safety state, and destinations hidden for password and
// unsafe links. Real MongoDB and Redis from .env.local; cleaned up at the end.

const { connectDB } = await import("@/lib/db");
const { getRedis } = await import("@/lib/redis");
const { getLinkPreview } = await import("@/lib/preview");
const { RESERVED_WORDS } = await import("@/lib/reserved");
const { LinkModel } = await import("@/models/Link");
const { default: PreviewPage } = await import("@/app/preview/[code]/page");

const tag = randomUUID().slice(0, 8);
const codes = [];

async function makeLink(name, extra = {}) {
  const code = `pv-${name}-${tag}`;
  codes.push(code);
  await LinkModel.create({ code, longUrl: `https://example.com/${name}/${tag}`, createdVia: "guest", ...extra });
  return code;
}

// Renders the async page part (inside <Suspense>) to HTML.
async function renderPreview(code) {
  const page = PreviewPage({ params: Promise.resolve({ code }) });
  const inner = page.props.children; // <Preview params=… />
  const element = await inner.type(inner.props);
  return renderToStaticMarkup(element);
}

beforeAll(async () => {
  await connectDB();
});

afterAll(async () => {
  await LinkModel.deleteMany({ code: { $in: codes } });
  await getRedis().del(...codes.map((code) => `link:hits:${code}`));
});

describe("getLinkPreview", () => {
  it("shows an active link and its destination", async () => {
    const code = await makeLink("active", { safetyStatus: "safe" });
    const preview = await getLinkPreview(code.toUpperCase()); // codes are case-insensitive
    expect(preview).toMatchObject({
      code,
      status: "active",
      safety: "safe",
      safeBrowsingChecked: true,
      hasPassword: false,
      destination: `https://example.com/active/${tag}`,
      hasRouting: false,
    });
    expect(preview.shortUrl.endsWith(`/${code}`)).toBe(true);
  });

  it("knows paused, scheduled and expired links", async () => {
    const paused = await makeLink("paused", { isActive: false });
    const scheduled = await makeLink("scheduled", { routing: { activatesAt: new Date(Date.now() + 3_600_000) } });
    const expired = await makeLink("expired", { expiresAt: new Date(Date.now() - 1000) });
    const usedUp = await makeLink("usedup", { maxClicks: 2 });
    await getRedis().set(`link:hits:${usedUp}`, 2); // both allowed clicks used

    expect((await getLinkPreview(paused)).status).toBe("paused");
    expect((await getLinkPreview(scheduled)).status).toBe("scheduled");
    expect((await getLinkPreview(expired)).status).toBe("expired");
    expect((await getLinkPreview(usedUp)).status).toBe("expired");
    // Reading the preview never uses up a click.
    expect(Number(await getRedis().get(`link:hits:${usedUp}`))).toBe(2);
  });

  it("says when a scheduled or expired link sends visitors to a fallback page", async () => {
    const fallbackUrl = `https://example.com/fallback/${tag}`;
    const scheduled = await makeLink("fb-scheduled", {
      routing: { activatesAt: new Date(Date.now() + 3_600_000), fallbackUrl },
    });
    const expired = await makeLink("fb-expired", { expiresAt: new Date(Date.now() - 1000), routing: { fallbackUrl } });
    const live = await makeLink("fb-live", { routing: { fallbackUrl } });

    expect((await getLinkPreview(scheduled)).usesFallback).toBe(true);
    expect((await getLinkPreview(expired)).usesFallback).toBe(true);
    expect((await getLinkPreview(live)).usesFallback).toBe(false); // active: the fallback is not used

    const html = await renderPreview(expired);
    expect(html).toContain("visitors are sent to a fallback");
    expect(html).not.toContain(fallbackUrl); // the fallback URL itself is not shown
    expect(await renderPreview(live)).not.toContain("fallback page");
  });

  it("hides the destination of a password link", async () => {
    const code = await makeLink("locked", { passwordHash: `hash-${randomUUID()}` });
    const preview = await getLinkPreview(code);
    expect(preview).toMatchObject({ hasPassword: true, destination: null, status: "active" });

    const html = await renderPreview(code);
    expect(html).toContain("This link is password protected");
    expect(html).not.toContain(`example.com/locked/${tag}`);
  });

  it("hides an unsafe link and offers no way to it", async () => {
    const code = await makeLink("bad", { safetyStatus: "unsafe" });
    expect(await getLinkPreview(code)).toMatchObject({ safety: "unsafe", destination: null });

    const html = await renderPreview(code);
    expect(html).toContain("Blocked as unsafe");
    expect(html).not.toContain(`example.com/bad/${tag}`);
    expect(html).not.toContain("Continue to the link");
  });

  it("marks reported links but still shows them", async () => {
    const code = await makeLink("reported", { reportCount: 1 });
    expect(await getLinkPreview(code)).toMatchObject({ safety: "reported", destination: `https://example.com/reported/${tag}` });
  });

  it("shows the destination as text and continues through the short link, not straight to it", async () => {
    const code = await makeLink("page");
    const html = await renderPreview(code);
    expect(html).toContain(`https://example.com/page/${tag}`);
    expect(html).not.toContain(`href="https://example.com/page/${tag}"`);
    expect(html).toContain(`href="/${code}"`);
    expect(html).toContain("Continue to the link");
  });

  it("returns null for unknown, deleted or odd codes, and the page answers 404", async () => {
    const deleted = await makeLink("deleted", { isDeleted: true });
    expect(await getLinkPreview(`no-such-${tag}`)).toBeNull();
    expect(await getLinkPreview(deleted)).toBeNull();
    expect(await getLinkPreview("../api")).toBeNull();
    expect(await getLinkPreview("")).toBeNull();

    // notFound() throws a special error that Next.js turns into a 404 page.
    await expect(renderPreview(`no-such-${tag}`)).rejects.toMatchObject({ digest: expect.stringContaining("404") });
  });

  it("is noindex and 'preview' is a reserved alias", async () => {
    const { metadata } = await import("@/app/preview/[code]/page");
    expect(metadata.robots).toMatchObject({ index: false });
    expect(RESERVED_WORDS).toContain("preview");
  });
});
