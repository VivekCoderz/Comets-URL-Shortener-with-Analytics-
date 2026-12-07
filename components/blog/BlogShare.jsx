import { linkedinShareUrl, whatsappShareUrl } from "@/components/ShareButtons";

// Share buttons for a blog post. Reuses the WhatsApp and LinkedIn share URLs
// from components/ShareButtons.jsx (that component's white buttons are made
// for the light dashboard, so the blog draws its own dark-theme buttons).
// Plain links: they work without JavaScript and open the apps on phones.

export function xShareUrl(text, url) {
  return `https://x.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`;
}

const buttonClass =
  "rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm font-medium text-zinc-200 transition hover:border-orange-300 hover:text-orange-300";

export default function BlogShare({ title, url }) {
  const links = [
    ["WhatsApp", whatsappShareUrl(`${title} ${url}`)],
    ["LinkedIn", linkedinShareUrl(url)],
    ["X", xShareUrl(title, url)],
  ];
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="mr-1 text-sm font-semibold text-zinc-300">Share this article</span>
      {links.map(([label, href]) => (
        <a
          key={label}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Share on ${label}`}
          className={buttonClass}
        >
          {label}
        </a>
      ))}
    </div>
  );
}
