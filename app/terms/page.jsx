import Link from "next/link";
import ContactLine from "@/components/ContactLine";
import PublicPage, { Prose } from "@/components/PublicPage";
import { LEGAL_UPDATED, pageMetadata } from "@/lib/site";

// /terms: the rules for using CometURL.
const title = "Terms of Service · CometURL";
const description = "The rules for using CometURL short links, QR codes, analytics and the API.";

export const metadata = pageMetadata({ title, description, path: "/terms" });

export default function TermsPage() {
  return (
    <PublicPage
      eyebrow="Legal"
      title="Terms of Service"
      intro={`Last updated: ${LEGAL_UPDATED}`}
      breadcrumbs={[{ name: "Home", path: "/" }, { name: "Terms of Service", path: "/terms" }]}
    >
      <Prose>
        <p>
          By using CometURL (the website, short links, QR codes and the API) you agree to these terms. If you don&apos;t
          agree, please don&apos;t use the service.
        </p>

        <h2>Your account</h2>
        <ul>
          <li>Give a real email address and keep your password and API keys secret. You are responsible for what happens with your account and keys.</li>
          <li>One person or organisation per account. Don&apos;t create accounts to get around limits.</li>
        </ul>

        <h2>Your links</h2>
        <ul>
          <li>You are responsible for where your links go and what you share them for.</li>
          <li>Links must follow the <Link href="/acceptable-use">Acceptable Use Policy</Link>. We may disable any link that breaks it, without notice, and we may close accounts that break it repeatedly.</li>
          <li>Custom aliases are first come, first served. We may take back aliases that impersonate others or mislead people.</li>
          <li>Deleted short codes are never given to anyone else, so an old printed QR code can&apos;t lead to someone else&apos;s page.</li>
        </ul>

        <h2>Plans and limits</h2>
        <ul>
          <li>The Free, Pro and Business plans and their limits are shown on the <Link href="/pricing">pricing page</Link>. We may change limits for new links with notice on that page.</li>
          <li>The API has per-key rate limits. Don&apos;t try to get around them.</li>
        </ul>

        <h2>The service</h2>
        <ul>
          <li>We work hard to keep links fast and online, but the service is provided “as is”, without guarantees of uptime or that it will suit a particular purpose.</li>
          <li>Analytics exclude bots and refreshes by design, so they can differ from other tools.</li>
          <li>To the extent the law allows, we are not liable for indirect losses, lost profits or data from using or not being able to use CometURL.</li>
        </ul>

        <h2>Ending</h2>
        <p>
          You can stop using CometURL at any time and ask us to delete your account. We may suspend accounts that put other
          people at risk or break these terms.
        </p>

        <h2>Changes and contact</h2>
        <p>If we change these terms, we update the date at the top of this page. Using CometURL after a change means you accept it.</p>
        <ContactLine topic="questions about these terms" />
      </Prose>
    </PublicPage>
  );
}
