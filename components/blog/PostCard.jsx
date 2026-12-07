import Link from "next/link";
import { formatDate, postPath, readingTime } from "@/lib/blog";

// One blog post as a card (/blog list and "Related articles").
// The whole card is the link, so it is easy to tap on a phone.
// headingLevel: "h2" on /blog, "h3" under the "Related articles" heading.
export default function PostCard({ post, headingLevel = "h2" }) {
  const Heading = headingLevel;
  return (
    <Link
      href={postPath(post.slug)}
      className="group flex h-full flex-col rounded-2xl border border-white/10 bg-white/5 p-6 transition hover:-translate-y-0.5 hover:border-orange-300/50 hover:bg-white/[0.07]"
    >
      <p className="text-xs text-zinc-400">
        <time dateTime={post.datePublished}>{formatDate(post.datePublished)}</time> · {readingTime(post)} min read
      </p>
      <Heading className="mt-3 text-lg leading-snug font-semibold text-white group-hover:text-orange-200">
        {post.title}
      </Heading>
      <p className="mt-2 line-clamp-3 text-sm leading-6 text-zinc-300">{post.description}</p>
      <span className="mt-auto pt-4 text-sm font-medium text-orange-300">
        Read the guide{" "}
        <span aria-hidden="true" className="inline-block transition-transform group-hover:translate-x-0.5">
          →
        </span>
      </span>
    </Link>
  );
}
