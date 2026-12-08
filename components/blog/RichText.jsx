import Link from "next/link";
import { parseInline } from "@/lib/blog/inline";

// Renders one line of blog text with its [links](/path) and `code`.
// lib/blog/inline.js has already refused unsafe links, and React escapes all
// text, so no HTML from a post can ever reach the page.
export default function RichText({ text }) {
  return parseInline(text).map((part, index) => {
    if (part.type === "code") {
      return (
        <code key={index} className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[0.9em] break-words text-orange-200">
          {part.text}
        </code>
      );
    }
    if (part.type === "link") {
      const className = "font-medium text-orange-300 underline decoration-orange-300/40 underline-offset-4 hover:decoration-orange-300";
      // Our own pages: client-side navigation. Other sites: new tab.
      return part.internal ? (
        <Link key={index} href={part.href} className={className}>
          {part.text}
        </Link>
      ) : (
        <a key={index} href={part.href} target="_blank" rel="noopener noreferrer" className={className}>
          {part.text}
        </a>
      );
    }
    return part.text;
  });
}
