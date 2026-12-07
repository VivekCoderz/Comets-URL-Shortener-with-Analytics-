import Link from "next/link";
import JsonLd from "@/components/JsonLd";
import { siteUrl } from "@/lib/site";

// Visible breadcrumb (Home › Blog › Post) plus the same trail as
// BreadcrumbList structured data, so Google can show it in results.
// items: [{ name, href }], the last one is the current page.
// (Blog-only for now; may be merged with a shared Breadcrumbs component later.)

export function breadcrumbJsonLd(items) {
  const base = siteUrl();
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: `${base}${item.href === "/" ? "" : item.href}`,
    })),
  };
}

export default function BlogBreadcrumbs({ items }) {
  return (
    <>
      <JsonLd data={breadcrumbJsonLd(items)} />
      <nav aria-label="Breadcrumb" className="text-sm text-zinc-400">
        <ol className="flex flex-wrap items-center gap-x-2 gap-y-1">
          {items.map((item, index) => {
            const isLast = index === items.length - 1;
            return (
              <li key={item.href} className="flex min-w-0 items-center gap-2">
                {isLast ? (
                  <span aria-current="page" className="line-clamp-1 text-zinc-300">
                    {item.name}
                  </span>
                ) : (
                  <>
                    <Link href={item.href} className="transition hover:text-orange-300">
                      {item.name}
                    </Link>
                    <span aria-hidden="true" className="text-zinc-600">
                      ›
                    </span>
                  </>
                )}
              </li>
            );
          })}
        </ol>
      </nav>
    </>
  );
}
