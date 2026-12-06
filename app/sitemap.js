import { PUBLIC_PAGES, siteUrl } from "@/lib/site";

// /sitemap.xml: the public pages (list in lib/site.js). Users' short links
// are not listed: they are redirects to other people's sites.
// A fixed date, so the sitemap only changes when we change a page.
const LAST_CHANGED = new Date("2026-12-06T00:00:00+05:30");

export default function sitemap() {
  return PUBLIC_PAGES.map(({ path, priority, changeFrequency }) => ({
    url: `${siteUrl()}${path === "/" ? "" : path}`,
    lastModified: LAST_CHANGED,
    changeFrequency,
    priority,
  }));
}
