import { plainText } from "@/lib/blog/inline";
import { SITE_NAME, siteUrl } from "@/lib/site";
import howToShortenAUrl from "@/lib/blog/posts/how-to-shorten-a-url";
import howUrlShortenersWork from "@/lib/blog/posts/how-url-shorteners-work";
import howToTrackLinkClicks from "@/lib/blog/posts/how-to-track-link-clicks";
import whatIsACustomUrl from "@/lib/blog/posts/what-is-a-custom-url";
import urlShortenerVsQrCode from "@/lib/blog/posts/url-shortener-vs-qr-code";
import howToCreateBrandedShortLinks from "@/lib/blog/posts/how-to-create-branded-short-links";
import howToUseUtmParameters from "@/lib/blog/posts/how-to-use-utm-parameters";
import bestFreeUrlShorteners from "@/lib/blog/posts/best-free-url-shorteners";
import bestBitlyAlternatives from "@/lib/blog/posts/best-bitly-alternatives";
import tinyurlVsBitly from "@/lib/blog/posts/tinyurl-vs-bitly";

// The blog: posts are plain JS modules in lib/blog/posts/*.js (no database,
// no Markdown package). Each post looks like:
//   { slug, title, description, datePublished: "YYYY-MM-DD",
//     dateModified?  (only when the post was really updated),
//     author: { name }, tags: [...],
//     tools: [{ label, href }]   CometURL pages the post is about (the CTA),
//     body: [blocks] }
// Blocks: { type: "h2", text, id } | { type: "p", text } | { type: "ul", items }
//         | { type: "ol", items } | { type: "tip", text } | { type: "table", head, rows }
// Text may contain [label](/path) links and `code` (see lib/blog/inline.js).
//
// To add a post: create the file, import it here and add it to ALL_POSTS.

const ALL_POSTS = [
  howToShortenAUrl,
  howUrlShortenersWork,
  howToTrackLinkClicks,
  whatIsACustomUrl,
  urlShortenerVsQrCode,
  howToCreateBrandedShortLinks,
  howToUseUtmParameters,
  // Comparison posts: competitor facts checked on official pages, 2026-12-08.
  bestFreeUrlShorteners,
  bestBitlyAlternatives,
  tinyurlVsBitly,
];

// Newest first. Posts from the same day keep the order of ALL_POSTS
// (Array.sort is stable).
export const POSTS = [...ALL_POSTS].sort((a, b) => b.datePublished.localeCompare(a.datePublished));

export const BLOG_PATH = "/blog";

export function postPath(slug) {
  return `${BLOG_PATH}/${slug}`;
}

export function getAllPosts() {
  return POSTS;
}

// null when there is no post with this slug (the page then shows a 404).
export function getPost(slug) {
  return POSTS.find((post) => post.slug === slug) ?? null;
}

// The date the post last changed: dateModified if it was updated, else the
// day it was published.
export function lastChanged(post) {
  return post.dateModified ?? post.datePublished;
}

// "2026-12-07" → a Date at midnight India time (for the sitemap).
export function toDate(day) {
  return new Date(`${day}T00:00:00+05:30`);
}

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

// "2026-12-07" → "7 December 2026". Done by hand so the server's time zone
// can never move the date by a day.
export function formatDate(day) {
  const [year, month, date] = day.split("-").map(Number);
  return `${date} ${MONTHS[month - 1]} ${year}`;
}

// ---- Reading time and table of contents ------------------------------------

// Every piece of text a reader sees in a block.
function blockTexts(block) {
  switch (block.type) {
    case "ul":
    case "ol":
      return block.items;
    case "table":
      return [...block.head, ...block.rows.flat()];
    default:
      return [block.text];
  }
}

export function wordCount(post) {
  const words = [post.title, post.description, ...post.body.flatMap(blockTexts)]
    .map(plainText)
    .join(" ")
    .split(/\s+/)
    .filter(Boolean);
  return words.length;
}

// Minutes at 200 words a minute (an average reading speed), at least 1.
export function readingTime(post) {
  return Math.max(1, Math.ceil(wordCount(post) / 200));
}

// The h2 headings, for "On this page". Each id is the anchor (#id).
export function tableOfContents(post) {
  return post.body.filter((block) => block.type === "h2").map(({ id, text }) => ({ id, text }));
}

// ---- Related posts -----------------------------------------------------------

// Other posts that share the most tags with this one (at least one tag).
export function relatedPosts(post, limit = 3) {
  const tags = new Set(post.tags);
  return POSTS.filter((other) => other.slug !== post.slug)
    .map((other) => ({ other, shared: other.tags.filter((tag) => tags.has(tag)).length }))
    .filter(({ shared }) => shared > 0)
    .sort((a, b) => b.shared - a.shared) // stable: ties keep newest-first order
    .slice(0, limit)
    .map(({ other }) => other);
}

// ---- SEO ---------------------------------------------------------------------

// Page <title>, description, canonical URL and the Open Graph "article" card.
export function postMetadata(post) {
  // seoTitle (optional): a shorter title for search results only, because
  // Google cuts titles after about 60 characters. The page heading and the
  // article card keep the full post.title.
  const title = `${post.seoTitle ?? post.title} · ${SITE_NAME}`;
  const path = postPath(post.slug);
  return {
    title,
    description: post.description,
    alternates: { canonical: path },
    openGraph: {
      type: "article",
      title,
      description: post.description,
      url: path,
      siteName: SITE_NAME,
      locale: "en_IN",
      publishedTime: post.datePublished,
      ...(post.dateModified ? { modifiedTime: post.dateModified } : {}),
      authors: [post.author.name],
      tags: post.tags,
      images: [{ url: "/assets/og-image.png", width: 1200, height: 630, alt: post.title }],
    },
    twitter: { card: "summary_large_image", title, description: post.description, images: ["/assets/og-image.png"] },
  };
}

// schema.org Article for search engines. dateModified only when it exists.
export function articleJsonLd(post) {
  const url = siteUrl();
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.title,
    description: post.description,
    datePublished: post.datePublished,
    ...(post.dateModified ? { dateModified: post.dateModified } : {}),
    author: { "@type": "Organization", name: post.author.name, url },
    publisher: {
      "@type": "Organization",
      name: SITE_NAME,
      url,
      logo: { "@type": "ImageObject", url: `${url}/assets/apple-touch-icon.png` },
    },
    mainEntityOfPage: { "@type": "WebPage", "@id": `${url}${postPath(post.slug)}` },
    image: `${url}/assets/og-image.png`,
    keywords: post.tags.join(", "),
  };
}

// Sitemap entries for every post (app/sitemap.js adds them).
export function blogSitemapEntries() {
  return POSTS.map((post) => ({
    url: `${siteUrl()}${postPath(post.slug)}`,
    lastModified: toDate(lastChanged(post)),
    changeFrequency: "monthly",
    priority: 0.6,
  }));
}

// /blog itself changes whenever the newest post is added or updated.
export function blogLastModified() {
  const latest = POSTS.map(lastChanged).sort().at(-1);
  return toDate(latest);
}
