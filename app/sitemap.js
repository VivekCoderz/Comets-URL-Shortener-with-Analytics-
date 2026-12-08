import { blogLastModified, blogSitemapEntries } from "@/lib/blog";
import { PUBLIC_PAGES, siteUrl } from "@/lib/site";

// /sitemap.xml: the public pages (list in lib/site.js) and every blog post
// (lib/blog). Users' short links are not listed: they are redirects to other
// people's sites.
// lastModified is a fixed date, so the sitemap only changes when we change a
// page: the page's own lastModified if it has one, else this default.
// /blog changes when a post is added or updated.
const LAST_CHANGED = "2026-12-07T00:00:00+05:30";

export default function sitemap() {
  const pages = PUBLIC_PAGES.map(({ path, priority, changeFrequency, lastModified }) => ({
    url: `${siteUrl()}${path === "/" ? "" : path}`,
    lastModified: path === "/blog" ? blogLastModified() : new Date(lastModified ?? LAST_CHANGED),
    changeFrequency,
    priority,
  }));
  return [...pages, ...blogSitemapEntries()];
}
