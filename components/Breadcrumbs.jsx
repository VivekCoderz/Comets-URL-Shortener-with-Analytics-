import Link from "next/link";
import JsonLd from "@/components/JsonLd";
import { breadcrumbJsonLd } from "@/lib/site";

// "Home / Pricing" trail at the top of a public page, plus the same trail as
// BreadcrumbList structured data, so Google can show it in search results.
//   items  [{ name: "Home", path: "/" }, …, { name: "Pricing", path: "/pricing" }]
//          Home first, the current page last.
//   dark   true on the dark pages (light text), false on white pages
// The last item is the page you are on, so it is plain text, not a link.
export default function Breadcrumbs({ items, dark = true, className = "" }) {
  const linkColor = dark ? "text-zinc-400 hover:text-white" : "text-zinc-500 hover:text-zinc-900";
  const currentColor = dark ? "text-zinc-200" : "text-zinc-900";

  return (
    <>
      <JsonLd data={breadcrumbJsonLd(items)} />
      <nav aria-label="Breadcrumb" className={`text-sm ${className}`}>
        <ol className="flex flex-wrap items-center gap-1.5">
          {items.map((item, index) => {
            const isLast = index === items.length - 1;
            return (
              <li key={item.path} className="flex items-center gap-1.5">
                {isLast ? (
                  <span aria-current="page" className={currentColor}>
                    {item.name}
                  </span>
                ) : (
                  <>
                    <Link href={item.path} className={`transition-colors ${linkColor}`}>
                      {item.name}
                    </Link>
                    <span aria-hidden="true" className="text-zinc-500">
                      /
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
