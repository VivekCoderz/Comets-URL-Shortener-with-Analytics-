import Link from "next/link";
import { BrandMark } from "@/components/BrandLogo";
import StatusPage from "@/components/StatusPage";

// Shown with a 404 status for any unknown page, and for a short code that
// doesn't exist or was deleted (the redirect route sends people to
// /link-not-found, which calls notFound()). Next.js adds "noindex" itself.
// Below the message: links to the main tools, so nobody is stuck here.
export const metadata = { title: "Page not found · CometURL" };

const HELPFUL_LINKS = [
  ["Shorten a link", "/"],
  ["QR code generator", "/qr-code-generator"],
  ["WhatsApp link generator", "/whatsapp-link-shortener"],
  ["Instagram bio link", "/instagram-bio-link"],
  ["All features", "/features"],
  ["API docs", "/docs"],
  ["Report a link", "/report"],
];

// "404" where the 0 is a planet with the CometURL comet orbiting it.
function LostInSpace() {
  return (
    <div
      className="flex items-center gap-2 text-7xl font-black tracking-tighter sm:text-8xl"
      aria-label="404"
    >
      <span aria-hidden="true">4</span>
      <span
        aria-hidden="true"
        className="relative grid h-24 w-24 place-items-center sm:h-28 sm:w-28"
      >
        <span className="absolute inset-2 rounded-full bg-linear-to-br from-blue-600 to-[#050B2B] shadow-[inset_-8px_-8px_20px_rgba(0,0,0,0.5)]" />
        <span className="absolute inset-0 rounded-full border border-dashed border-white/20" />
        <span className="animate-orbit absolute inset-0">
          <BrandMark className="absolute -top-3 left-1/2 h-9 w-9 -translate-x-1/2" />
        </span>
      </span>
      <span aria-hidden="true">4</span>
    </div>
  );
}

export default function NotFound() {
  return (
    <StatusPage
      badge={<LostInSpace />}
      title="This link drifted into space"
      message="Check the address for typos. If it was a short link, its owner may have deleted it."
      actionLabel="Back to CometURL"
    >
      <nav aria-label="Popular pages" className="mt-4 text-sm">
        <p className="mb-3 text-zinc-400">Or try one of these:</p>
        <ul className="flex flex-wrap justify-center gap-2">
          {HELPFUL_LINKS.map(([label, href]) => (
            <li key={href}>
              <Link
                href={href}
                className="inline-block rounded-full border border-white/15 px-3 py-1 text-zinc-200 hover:border-orange-300 hover:text-orange-300"
              >
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </StatusPage>
  );
}
