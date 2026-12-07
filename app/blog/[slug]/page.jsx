import Link from "next/link";
import { notFound } from "next/navigation";
import JsonLd from "@/components/JsonLd";
import SiteHeader from "@/components/SiteHeader";
import { Footer } from "@/components/home/LandingSections";
import BlogBreadcrumbs from "@/components/blog/BlogBreadcrumbs";
import BlogShare from "@/components/blog/BlogShare";
import PostBody from "@/components/blog/PostBody";
import PostCard from "@/components/blog/PostCard";
import TableOfContents from "@/components/blog/TableOfContents";
import {
  articleJsonLd,
  formatDate,
  getAllPosts,
  getPost,
  postMetadata,
  postPath,
  readingTime,
  relatedPosts,
  tableOfContents,
} from "@/lib/blog";
import { siteUrl } from "@/lib/site";

// /blog/[slug]: one article. Every post is built at build time
// (generateStaticParams); any other slug shows the 404 page.

export function generateStaticParams() {
  return getAllPosts().map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const post = getPost(slug);
  if (!post) notFound();
  return postMetadata(post);
}

export default async function BlogPostPage({ params }) {
  const { slug } = await params;
  const post = getPost(slug);
  if (!post) notFound();

  const toc = tableOfContents(post);
  const related = relatedPosts(post);
  const url = `${siteUrl()}${postPath(post.slug)}`;

  return (
    <div className="relative flex flex-1 flex-col overflow-x-clip bg-[#050B2B] text-white">
      <div aria-hidden="true" className="pointer-events-none absolute -top-24 -left-24 h-96 w-96 rounded-full bg-orange-600/25 blur-3xl" />
      <div aria-hidden="true" className="pointer-events-none absolute -top-24 -right-24 h-96 w-96 rounded-full bg-blue-600/20 blur-3xl" />
      <JsonLd data={articleJsonLd(post)} />
      <SiteHeader dark />

      <main className="relative mx-auto flex w-full max-w-6xl flex-col gap-10 px-4 py-10 sm:px-8 sm:py-14">
        <BlogBreadcrumbs
          items={[
            { name: "Home", href: "/" },
            { name: "Blog", href: "/blog" },
            { name: post.title, href: postPath(post.slug) },
          ]}
        />

        <header className="max-w-3xl">
          <h1 className="text-3xl leading-tight font-bold tracking-tight sm:text-5xl sm:leading-tight">{post.title}</h1>
          <p className="mt-4 text-lg leading-8 text-zinc-300">{post.description}</p>
          <p className="mt-5 flex flex-wrap gap-x-3 gap-y-1 text-sm text-zinc-400">
            <span>
              By <span className="text-zinc-200">{post.author.name}</span>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Published <time dateTime={post.datePublished}>{formatDate(post.datePublished)}</time>
            </span>
            {post.dateModified && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  Updated <time dateTime={post.dateModified}>{formatDate(post.dateModified)}</time>
                </span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span>{readingTime(post)} min read</span>
          </p>
        </header>

        <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_260px]">
          <article className="min-w-0 max-w-3xl">
            {/* Phones and tablets: the contents fold away above the article. */}
            <details className="mb-8 rounded-2xl border border-white/10 bg-white/5 px-5 py-4 lg:hidden">
              <summary className="cursor-pointer text-sm font-semibold text-white">On this page</summary>
              <div className="mt-3">
                <TableOfContents items={toc} />
              </div>
            </details>

            <PostBody blocks={post.body} />

            {/* Call to action: the CometURL tools this post is about. */}
            <section aria-labelledby="post-cta" className="mt-12 rounded-2xl border border-orange-400/30 bg-linear-to-br from-orange-500/15 to-blue-600/10 p-6 sm:p-8">
              <h2 id="post-cta" className="text-xl font-bold sm:text-2xl">
                Try it on CometURL
              </h2>
              <p className="mt-2 text-zinc-300">Free to start. Shorten a link and make a QR code without signing up.</p>
              <div className="mt-5 flex flex-wrap gap-3">
                {post.tools.map((tool, index) => (
                  <Link
                    key={tool.href}
                    href={tool.href}
                    className={
                      index === 0
                        ? "rounded-lg bg-linear-to-r from-orange-500 to-orange-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-orange-500/25 transition hover:shadow-orange-500/40"
                        : "rounded-lg border border-white/25 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/10"
                    }
                  >
                    {tool.label}
                  </Link>
                ))}
              </div>
            </section>

            <div className="mt-10 border-t border-white/10 pt-6">
              <BlogShare title={post.title} url={url} />
            </div>
          </article>

          {/* Large screens: the contents stay in view while reading. */}
          <aside className="hidden lg:block">
            <nav aria-label="On this page" className="sticky top-24">
              <p className="mb-3 text-sm font-semibold text-white">On this page</p>
              <TableOfContents items={toc} />
            </nav>
          </aside>
        </div>

        {related.length > 0 && (
          <section aria-labelledby="related-posts" className="border-t border-white/10 pt-10">
            <h2 id="related-posts" className="text-2xl font-bold">
              Related articles
            </h2>
            <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((other) => (
                <li key={other.slug}>
                  <PostCard post={other} headingLevel="h3" />
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>

      <Footer />
    </div>
  );
}
