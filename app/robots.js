import { siteUrl } from "@/lib/site";

// /robots.txt: let search engines read the public pages, keep them out of
// the API, the dashboard and the password / status pages. Short links
// themselves are 302 redirects, which search engines don't index anyway.
export default function robots() {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/api/", "/dashboard", "/p/", "/expired", "/unsafe", "/link-not-found", "/link-scheduled"],
      },
    ],
    sitemap: `${siteUrl()}/sitemap.xml`,
    host: siteUrl(),
  };
}
