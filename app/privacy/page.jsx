import Link from "next/link";
import ContactLine from "@/components/ContactLine";
import PublicPage, { Prose } from "@/components/PublicPage";
import { LEGAL_UPDATED, pageMetadata } from "@/lib/site";

// /privacy: what we collect and why. Keep this in step with the code:
// models/*.js, lib/enrich.js (visitor hash), lib/clicks.js, models/Click.js (180-day TTL),
// models/AuditLog.js (90-day TTL), lib/safeBrowsing.js.
const title = "Privacy Policy · CometURL";
const description = "What CometURL collects, why, how long we keep it, and your choices. We never store IP addresses.";

export const metadata = pageMetadata({ title, description, path: "/privacy" });

export default function PrivacyPage() {
  return (
    <PublicPage
      eyebrow="Legal"
      title="Privacy Policy"
      intro={`Last updated: ${LEGAL_UPDATED}`}
      breadcrumbs={[{ name: "Home", path: "/" }, { name: "Privacy Policy", path: "/privacy" }]}
    >
      <Prose>
        <p>
          CometURL is a link shortener built by Team Comets. This page explains, in plain words, what we collect when
          you use it and what we do with it. <strong>We never sell your data and we never store IP addresses.</strong>
        </p>

        <h2>If you have an account</h2>
        <ul>
          <li>Your name, email address and plan (Free or Pro).</li>
          <li>Your password, stored only as a bcrypt hash. Nobody, including us, can read it.</li>
          <li>Your links: the long address, the short code, the title and the settings you choose (expiry, click limit, QR colours and logo, routing rules). A link password is stored only as a hash.</li>
          <li>API keys, stored only as a SHA-256 hash; you see the full key once.</li>
          <li>An activity log of logins, failed logins and changes to your account, kept for 90 days, so you can spot anything you don&apos;t recognise.</li>
        </ul>

        <h2>When someone clicks a short link</h2>
        <ul>
          <li>The country and city (from our hosting provider&apos;s location headers), device type, browser, operating system and the website the visitor came from (the domain only, not the full page address).</li>
          <li>To count unique visitors, a one-way hash of the IP address, browser and a secret salt that changes every day. The IP address itself is held only for a few seconds while the click is processed and is never saved.</li>
          <li>Raw click records are deleted automatically after 180 days. Daily totals (numbers only) are kept so your charts keep working.</li>
        </ul>

        <h2>Cookies</h2>
        <p>
          We use one cookie: the login cookie that keeps you signed in. It is HTTP-only, so page scripts can&apos;t read it.
          We don&apos;t use advertising or third-party tracking cookies.
        </p>

        <h2>Services we rely on</h2>
        <ul>
          <li><strong>Vercel</strong> hosts the website.</li>
          <li><strong>MongoDB Atlas</strong> stores accounts, links and analytics.</li>
          <li><strong>Upstash</strong> (Redis) holds short-lived caches, counters and the click queue.</li>
          <li><strong>Google Safe Browsing</strong>: we send the destination address of each link to Google to check it for malware and phishing.</li>
        </ul>

        <h2>Reports</h2>
        <p>
          When you <Link href="/report">report a link</Link>, we save the link, the reason and your message. We don&apos;t ask who you are, and
          only a salted hash of your IP address is kept, to stop the same person reporting a link many times.
        </p>

        <h2>Your choices</h2>
        <ul>
          <li>You can edit or delete any of your links from the dashboard. Deleted links stop working at once.</li>
          <li>You can revoke API keys at any time.</li>
          <li>To get a copy of your data or to delete your account, contact us (below). We reply within 30 days.</li>
        </ul>

        <h2>Changes and contact</h2>
        <p>If we change this policy, we update the date at the top of this page.</p>
        <ContactLine topic="privacy questions" />
      </Prose>
    </PublicPage>
  );
}
