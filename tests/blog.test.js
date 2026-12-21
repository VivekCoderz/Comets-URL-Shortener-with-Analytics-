import { describe, expect, it } from "vitest";
import sitemap from "@/app/sitemap";
import { generateMetadata, generateStaticParams } from "@/app/blog/[slug]/page";
import { breadcrumbJsonLd } from "@/components/blog/BlogBreadcrumbs";
import {
  articleJsonLd,
  formatDate,
  getPost,
  POSTS,
  postMetadata,
  readingTime,
  relatedPosts,
  tableOfContents,
  wordCount,
} from "@/lib/blog";
import { isSafeHref, parseInline } from "@/lib/blog/inline";
import { isReserved } from "@/lib/reserved";
import { PUBLIC_PAGES, siteUrl } from "@/lib/site";

// The blog (lib/blog, app/blog): post data, the safe link parser, SEO.
// No database or Redis: posts are plain JS modules.

const BLOCK_TYPES = ["h2", "p", "ul", "ol", "tip", "table"];

// The comparison posts (competitor facts checked on official pages, 2026-12-08).
const COMPARISON_POSTS = ["best-free-url-shorteners", "best-bitly-alternatives", "tinyurl-vs-bitly"];
// Official sites the comparison posts may link to (the host or a subdomain).
const OFFICIAL_DOMAINS = ["bitly.com", "tinyurl.com", "rebrandly.com", "short.io"];
const DAY = /^\d{4}-\d{2}-\d{2}$/;

// Every piece of text in a post, to check its links.
function allTexts(post) {
  return post.body.flatMap((block) => {
    if (block.type === "ul" || block.type === "ol") return block.items;
    if (block.type === "table") return [...block.head, ...block.rows.flat()];
    return [block.text];
  });
}

describe("blog posts", () => {
  it("has the 7 launch posts and 3 comparison posts with unique slugs", () => {
    const slugs = POSTS.map((post) => post.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(slugs).toEqual(
      expect.arrayContaining([
        "how-to-shorten-a-url",
        "how-url-shorteners-work",
        "how-to-track-link-clicks",
        "what-is-a-custom-url",
        "url-shortener-vs-qr-code",
        "how-to-create-branded-short-links",
        "how-to-use-utm-parameters",
        ...COMPARISON_POSTS,
      ]),
    );
  });

  it("are sorted newest first", () => {
    const dates = POSTS.map((post) => post.datePublished);
    expect(dates).toEqual([...dates].sort().reverse());
  });

  it.each(POSTS.map((post) => [post.slug, post]))("%s has every required field", (_slug, post) => {
    expect(post.slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    expect(post.title.length).toBeGreaterThan(10);
    // Search results cut descriptions at about 160 characters.
    expect(post.description.length).toBeGreaterThan(50);
    expect(post.description.length).toBeLessThanOrEqual(230);
    expect(post.datePublished).toMatch(DAY);
    if ("dateModified" in post) {
      expect(post.dateModified).toMatch(DAY);
      expect(post.dateModified > post.datePublished).toBe(true);
    }
    expect(post.author).toEqual({ name: "CometURL Team" });
    expect(post.tags.length).toBeGreaterThan(0);
    expect(post.tools.length).toBeGreaterThan(0);
    expect(post.body.length).toBeGreaterThan(5);
    for (const block of post.body) expect(BLOCK_TYPES).toContain(block.type);
    for (const block of post.body.filter((b) => b.type === "table")) {
      for (const row of block.rows) expect(row).toHaveLength(block.head.length);
    }
  });

  it.each(POSTS.map((post) => [post.slug, post]))("%s is a full-length article", (_slug, post) => {
    const words = wordCount(post);
    expect(words).toBeGreaterThanOrEqual(900);
    expect(words).toBeLessThanOrEqual(1500);
  });

  it.each(POSTS.map((post) => [post.slug, post]))("%s has unique, valid table-of-contents ids", (_slug, post) => {
    const toc = tableOfContents(post);
    expect(toc.length).toBeGreaterThanOrEqual(3);
    const ids = toc.map((item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    // The page also uses these ids, so a heading must not take one of them.
    for (const id of ids) expect(["post-cta", "related-posts"]).not.toContain(id);
  });

  it.each(POSTS.map((post) => [post.slug, post]))("%s only links to safe, existing pages", (_slug, post) => {
    const pages = new Set([
      ...PUBLIC_PAGES.map((page) => page.path),
      ...POSTS.map((p) => `/blog/${p.slug}`),
    ]);
    for (const text of allTexts(post)) {
      // Every [label](href) in the text must survive the parser as a link.
      const written = [...text.matchAll(/\[([^\]]+)\]\(([^)]+)\)/g)].map((match) => match[2]);
      const parsed = parseInline(text).filter((part) => part.type === "link").map((part) => part.href);
      expect(parsed).toEqual(written);
      for (const href of parsed.filter((h) => h.startsWith("/"))) expect(pages.has(href), href).toBe(true);
    }
    for (const tool of post.tools) expect(pages.has(tool.href), tool.href).toBe(true);
  });
});

describe("comparison posts", () => {
  const posts = COMPARISON_POSTS.map((slug) => [slug, getPost(slug)]);

  it.each(posts)("%s is dated 2026-12-08 and tagged as a comparison", (_slug, post) => {
    expect(post).not.toBeNull();
    expect(post.datePublished).toBe("2026-12-08");
    expect(post.tags).toContain("comparison");
  });

  it.each(posts)("%s only links out to official competitor sites or CometURL", (_slug, post) => {
    const ours = new URL(siteUrl()).hostname;
    const external = allTexts(post)
      .flatMap((text) => parseInline(text))
      .filter((part) => part.type === "link" && !part.internal)
      .map((part) => new URL(part.href));
    expect(external.length).toBeGreaterThan(0);
    for (const url of external) {
      expect(url.protocol).toBe("https:");
      const official = OFFICIAL_DOMAINS.some((d) => url.hostname === d || url.hostname.endsWith(`.${d}`));
      expect(official || url.hostname === ours, url.href).toBe(true);
    }
  });

  it.each(posts)("%s has a Sources section, a trademark note and links to /compare pages", (_slug, post) => {
    expect(post.body.some((block) => block.type === "h2" && block.id === "sources")).toBe(true);
    expect(post.body.at(-1).text).toMatch(/trademarks of their owners/);
    const hrefs = allTexts(post).flatMap((text) => parseInline(text)).map((part) => part.href);
    // At least one link to a real /compare/<competitor> page (listed in PUBLIC_PAGES).
    const comparePages = PUBLIC_PAGES.map((page) => page.path).filter((path) => path.startsWith("/compare/"));
    expect(hrefs.some((href) => comparePages.includes(href))).toBe(true);
  });

  it.each(posts)("%s states CometURL's limitations and never calls it the best", (_slug, post) => {
    const text = allTexts(post).join(" ");
    expect(text).toMatch(/no custom domains/i);
    expect(text).toMatch(/team accounts/i);
    expect(text).not.toMatch(/CometURL is the best/i);
  });
});

describe("reading time", () => {
  const post = (words) => ({
    title: "",
    description: "",
    body: [{ type: "p", text: Array.from({ length: words }, () => "word").join(" ") }],
  });

  it("is words / 200, rounded up, at least 1 minute", () => {
    expect(readingTime(post(0))).toBe(1);
    expect(readingTime(post(200))).toBe(1);
    expect(readingTime(post(201))).toBe(2);
    expect(readingTime(post(1000))).toBe(5);
  });

  it("counts link labels and list items, not URLs", () => {
    const sample = {
      title: "One two",
      description: "three",
      body: [
        { type: "p", text: "four [five six](https://example.com/a-very-long-path)" },
        { type: "ul", items: ["seven", "eight"] },
        { type: "table", head: ["nine"], rows: [["ten"]] },
      ],
    };
    expect(wordCount(sample)).toBe(10);
  });
});

describe("related posts", () => {
  it("shares at least one tag, never the post itself, at most 3", () => {
    for (const post of POSTS) {
      const related = relatedPosts(post);
      expect(related.length).toBeLessThanOrEqual(3);
      expect(related.length).toBeGreaterThan(0);
      for (const other of related) {
        expect(other.slug).not.toBe(post.slug);
        expect(other.tags.some((tag) => post.tags.includes(tag))).toBe(true);
      }
    }
  });
});

describe("inline link parser", () => {
  it("parses internal links, https links and code", () => {
    expect(parseInline("See [pricing](/pricing) and `utm_source`.")).toEqual([
      { type: "text", text: "See " },
      { type: "link", text: "pricing", href: "/pricing", internal: true },
      { type: "text", text: " and " },
      { type: "code", text: "utm_source" },
      { type: "text", text: "." },
    ]);
    expect(parseInline("[Docs](https://example.com/x)")).toEqual([
      { type: "link", text: "Docs", href: "https://example.com/x", internal: false },
    ]);
  });

  it.each([
    "javascript:alert(1)",
    "JavaScript:alert(1)",
    "data:text/html,<script>alert(1)</script>",
    "vbscript:msgbox(1)",
    "http://example.com",
    "//evil.example.com",
    "/\\evil.example.com",
    "mailto:someone@example.com",
    "ftp://example.com",
    "https://",
    "#<b>",
    "",
  ])("refuses the unsafe link %s", (href) => {
    expect(isSafeHref(href)).toBe(false);
  });

  it("turns an unsafe link into plain text (label only)", () => {
    expect(parseInline("Click [here](javascript:alert(1)) now")).toEqual([
      { type: "text", text: "Click " },
      { type: "text", text: "here" },
      { type: "text", text: ") now" },
    ]);
    expect(parseInline("[x](data:text/html,hi)").some((part) => part.type === "link")).toBe(false);
  });

  it("allows internal paths, page anchors and https URLs", () => {
    expect(isSafeHref("/blog/how-to-shorten-a-url")).toBe(true);
    expect(isSafeHref("#step-by-step")).toBe(true);
    expect(isSafeHref("https://support.google.com/analytics")).toBe(true);
  });

  it("keeps HTML as text (React escapes it when rendering)", () => {
    expect(parseInline("<img src=x onerror=alert(1)>")).toEqual([
      { type: "text", text: "<img src=x onerror=alert(1)>" },
    ]);
  });
});

describe("blog SEO", () => {
  it("lists /blog and every post in the sitemap with lastModified", () => {
    const entries = sitemap();
    const base = siteUrl();
    expect(entries.some((entry) => entry.url === `${base}/blog`)).toBe(true);
    for (const post of POSTS) {
      const entry = entries.find((e) => e.url === `${base}/blog/${post.slug}`);
      expect(entry, post.slug).toBeDefined();
      expect(entry.lastModified).toBeInstanceOf(Date);
      expect(entry.lastModified.getTime()).toBe(
        new Date(`${post.dateModified ?? post.datePublished}T00:00:00+05:30`).getTime(),
      );
    }
  });

  it("reserves /blog so nobody can take it as an alias", () => {
    expect(isReserved("blog")).toBe(true);
    expect(isReserved("Blog")).toBe(true);
  });

  it("pre-builds a page for every post", () => {
    expect(generateStaticParams()).toEqual(POSTS.map((post) => ({ slug: post.slug })));
  });

  it("gives each post its own title, description, canonical and article card", async () => {
    const post = getPost("how-to-use-utm-parameters");
    const metadata = await generateMetadata({ params: Promise.resolve({ slug: post.slug }) });
    expect(metadata).toEqual(postMetadata(post));
    expect(metadata.title).toBe(`${post.seoTitle ?? post.title} · CometURL`);
    expect(metadata.description).toBe(post.description);
    expect(metadata.alternates.canonical).toBe("/blog/how-to-use-utm-parameters");
    expect(metadata.openGraph.type).toBe("article");
    expect(metadata.openGraph.publishedTime).toBe(post.datePublished);
    expect("modifiedTime" in metadata.openGraph).toBe(post.dateModified !== undefined);

    const titles = POSTS.map((p) => postMetadata(p).title);
    expect(new Set(titles).size).toBe(titles.length);
    // Google cuts titles after about 60 characters (use seoTitle for long posts).
    for (const title of titles) expect(title.length, title).toBeLessThanOrEqual(60);
  });

  it("shows the 404 page for an unknown slug", async () => {
    expect(getPost("no-such-post")).toBeNull();
    await expect(generateMetadata({ params: Promise.resolve({ slug: "no-such-post" }) })).rejects.toThrow();
  });

  it("builds Article structured data, with dateModified only when set", () => {
    // A copy without dateModified, whatever the real post has.
    const post = { ...POSTS[0] };
    delete post.dateModified;
    const data = articleJsonLd(post);
    expect(data["@type"]).toBe("Article");
    expect(data.headline).toBe(post.title);
    expect(data.datePublished).toBe(post.datePublished);
    expect(data.author.name).toBe("CometURL Team");
    expect(data.publisher["@type"]).toBe("Organization");
    expect(data.mainEntityOfPage["@id"]).toBe(`${siteUrl()}/blog/${post.slug}`);
    expect("dateModified" in data).toBe(false);

    const updated = articleJsonLd({ ...post, dateModified: "2027-01-15" });
    expect(updated.dateModified).toBe("2027-01-15");
  });

  it("builds the breadcrumb trail as BreadcrumbList data", () => {
    const data = breadcrumbJsonLd([
      { name: "Home", href: "/" },
      { name: "Blog", href: "/blog" },
      { name: "Post", href: "/blog/how-to-shorten-a-url" },
    ]);
    expect(data["@type"]).toBe("BreadcrumbList");
    expect(data.itemListElement.map((item) => item.position)).toEqual([1, 2, 3]);
    expect(data.itemListElement[0].item).toBe(siteUrl());
    expect(data.itemListElement[2].item).toBe(`${siteUrl()}/blog/how-to-shorten-a-url`);
  });

  it("formats dates without time-zone surprises", () => {
    expect(formatDate("2026-12-07")).toBe("7 December 2026");
    expect(formatDate("2027-01-01")).toBe("1 January 2027");
  });
});
