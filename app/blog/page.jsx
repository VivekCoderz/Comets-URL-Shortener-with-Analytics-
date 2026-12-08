import JsonLd from "@/components/JsonLd";
import PublicPage from "@/components/PublicPage";
import PostCard from "@/components/blog/PostCard";
import { getAllPosts, postPath } from "@/lib/blog";
import { SITE_NAME, siteUrl } from "@/lib/site";

// /blog: every post as a card, newest first (posts live in lib/blog/posts).
const title = "Blog: Guides to Short Links, QR Codes and Link Tracking · CometURL";
const description =
  "Practical guides to shortening links, QR codes, click tracking, UTM parameters and branded links, with examples for WhatsApp, Instagram, college fests and small shops.";

export const metadata = {
  title,
  description,
  alternates: { canonical: "/blog" },
  openGraph: { title, description, url: "/blog" },
  twitter: { title, description },
};

export default function BlogIndexPage() {
  const posts = getAllPosts();
  const base = siteUrl();

  return (
    <PublicPage
      eyebrow="Blog"
      title="Guides for sharing links that work"
      intro="Practical guides to short links, QR codes, click tracking and UTM tags, written by the team that builds CometURL."
      width="max-w-6xl"
    >
      {/* schema.org Blog with its posts, for search engines. */}
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Blog",
          name: `${SITE_NAME} Blog`,
          url: `${base}/blog`,
          description,
          blogPost: posts.map((post) => ({
            "@type": "BlogPosting",
            headline: post.title,
            url: `${base}${postPath(post.slug)}`,
            datePublished: post.datePublished,
          })),
        }}
      />
      <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {posts.map((post) => (
          <li key={post.slug}>
            <PostCard post={post} />
          </li>
        ))}
      </ul>
    </PublicPage>
  );
}
