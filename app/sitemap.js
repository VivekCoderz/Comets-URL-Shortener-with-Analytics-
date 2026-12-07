import { blogLastModified, blogSitemapEntries } from "@/lib/blog";
import { PUBLIC_PAGES, siteUrl } from "@/lib/site";

// /sitemap.xml: the public pages (list in lib/site.js) and every blog post
// (lib/blog). Users' short links are not listed: they are redirects to other
// people's sites.
// A fixed date, so the sitemap only changes when we change a page.
const LAST_CHANGED = new Date("2026-12-06T00:00:00+05:30");

export default function sitemap() {
  const pages = PUBLIC_PAGES.map(({ path, priority, changeFrequency }) => ({
    url: `${siteUrl()}${path === "/" ? "" : path}`,
    // /blog changes when a post is added or updated.
    lastModified: path === "/blog" ? blogLastModified() : LAST_CHANGED,
    changeFrequency,
    priority,
  }));
  return [...pages, ...blogSitemapEntries()];
}
