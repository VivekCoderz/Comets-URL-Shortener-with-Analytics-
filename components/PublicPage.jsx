import Breadcrumbs from "@/components/Breadcrumbs";
import SiteHeader from "@/components/SiteHeader";
import { Footer } from "@/components/home/LandingSections";

// Frame for content pages (/features, /privacy, /terms, /acceptable-use):
// the dark site header, a "Home / …" breadcrumb trail, a heading, the page,
// and the site footer.
//   breadcrumbs  [{ name: "Home", path: "/" }, { name: "Privacy Policy", path: "/privacy" }]
export default function PublicPage({ eyebrow, title, intro, breadcrumbs, children, width = "max-w-4xl" }) {
  return (
    <div className="relative flex flex-1 flex-col overflow-x-clip bg-[#050B2B] text-white">
      <div aria-hidden="true" className="pointer-events-none absolute -top-24 -left-24 h-96 w-96 rounded-full bg-orange-600/25 blur-3xl" />
      <div aria-hidden="true" className="pointer-events-none absolute -top-24 -right-24 h-96 w-96 rounded-full bg-blue-600/20 blur-3xl" />
      <SiteHeader dark />
      <main className={`relative mx-auto flex w-full ${width} flex-col gap-10 px-4 py-14 sm:px-8`}>
        <header>
          {breadcrumbs && <Breadcrumbs items={breadcrumbs} className="mb-6" />}
          {eyebrow && <p className="text-sm font-semibold tracking-wide text-orange-300 uppercase">{eyebrow}</p>}
          <h1 className="mt-2 text-4xl font-bold tracking-tight sm:text-5xl">{title}</h1>
          {intro && <p className="mt-4 max-w-2xl text-lg text-zinc-300">{intro}</p>}
        </header>
        {children}
      </main>
      <Footer />
    </div>
  );
}

// Body text for the legal pages: readable line length, spaced headings.
export function Prose({ children }) {
  return (
    <div className="flex max-w-3xl flex-col gap-4 leading-relaxed text-zinc-300 [&_a]:text-orange-300 [&_a]:underline [&_h2]:mt-6 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-white [&_li]:ml-5 [&_li]:list-disc [&_strong]:text-white">
      {children}
    </div>
  );
}
