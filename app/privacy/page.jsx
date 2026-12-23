import Link from "next/link";
import ContactLine from "@/components/ContactLine";
import PublicPage, { Prose } from "@/components/PublicPage";
import { LEGAL_UPDATED, pageMetadata } from "@/lib/site";

// /privacy: what we collect and why. Keep this in step with the code:
// models/*.js, lib/enrich.js (visitor hash), lib/clicks.js, models/Click.js (180-day TTL),
// models/AuditLog.js (90-day TTL), lib/guestLinks.js (guest cookie), lib/siteVisits.js + components/SiteTracker.jsx
// (visits to our own pages; models/SiteEvent.js has the 90-day TTL), lib/safeBrowsing.js, lib/emailAlerts.js, lib/analytics.js (optional
// Google Analytics, only after consent).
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
          <li>Your name, email address and plan (Free, Pro or Business).</li>
          <li>Your password, stored only as a bcrypt hash. Nobody, including us, can read it.</li>
          <li>Your links: the long address, the short code, the title and the settings you choose (expiry, click limit, QR colours and logo, routing rules). A link password is stored only as a hash.</li>
          <li>API keys, stored only as a SHA-256 hash; you see the full key once.</li>
          <li>An activity log of logins, failed logins and changes to your account, kept for 90 days, so you can spot anything you don&apos;t recognise.</li>
        </ul>

        <h2>Emails we send you</h2>
        <ul>
          <li>
            If you have an account, we may email you when one of your links gets its first click, and once a week with your click
            numbers. We send no advertising and don&apos;t track whether you open an email.
          </li>
          <li>
            You can turn each one off on the Email alerts page of the dashboard, or with the link at the bottom of every email (no login
            needed). We save that choice and when we last wrote to you.
          </li>
        </ul>

        <h2>When someone clicks a short link</h2>
        <ul>
          <li>The country and city (from our hosting provider&apos;s location headers), device type, browser, operating system and the website the visitor came from (the domain only, not the full page address).</li>
          <li>To count unique visitors, a one-way hash of the IP address, browser and a secret salt that changes every day. The IP address itself is held only for a few seconds while the click is processed and is never saved.</li>
          <li>Raw click records are deleted automatically after 180 days. Daily totals (numbers only) are kept so your charts keep working.</li>
        </ul>

        <h2>When you visit our website</h2>
        <p>
          We count visits to our own pages ourselves, to see which pages and tools people use, where they find us, and how many people
          are on the site right now. Only the CometURL team can see this.
        </p>
        <ul>
          <li>
            The pages you open and when, and a few actions: shortening a link, copying a short link, downloading a QR code and pressing a
            plan button.
          </li>
          <li>
            The country and city (from our hosting provider&apos;s location headers), device type, browser, operating system, the website or app
            you came from (its name or domain only) and the campaign name if the link you followed had one.
          </li>
          <li>
            If you are logged in, these visits are linked to your account, so the team can see which account opened which page. If you
            are not logged in, we use the same one-way hash as for clicks. It changes every day and can&apos;t be turned back into an IP address.
          </li>
          <li>
            Nothing is stored in your browser for this: no cookie and no local storage. While a page is open it has a random number, so
            we can count how many people are here now; the number is gone when you close or reload the page. Page addresses are saved without anything after the
            &quot;?&quot;, and the addresses of short links and single-link pages are replaced with a general name.
          </li>
          <li>These records are deleted automatically after 90 days.</li>
          <li>
            We don&apos;t record these visits if your browser sends a &quot;Do Not Track&quot; or Global Privacy Control signal, or if you press Reject
            in the cookie bar.
          </li>
        </ul>

        <h2>Cookies</h2>
        <p>
          We use two cookies of our own. The login cookie keeps you signed in. If you shorten a link without an account, a guest cookie
          with a random number remembers that this browser made it, so we can show you your recent links with their click count, and move
          them to your account when you sign up or log in. With each of those links we save only a one-way hash of that number. The guest cookie is
          deleted when you sign up or log in, or 180 days after your last guest link. Both are HTTP-only, so page scripts can&apos;t read them.
          We don&apos;t use advertising cookies. Google Analytics cookies (below) are used only if you say yes.
        </p>

        <h2>Optional Google Analytics cookies</h2>
        {/* REQUIRED before NEXT_PUBLIC_GA_ID is set: turn OFF "Enhanced measurement"
            in the GA4 data stream (see .env.example). With it on, gtag.js sends full
            page addresses, outbound link clicks and site search by itself, and the
            list of actions and the "?" promise below would no longer be true. */}
        <ul>
          <li>
            When analytics is switched on, a bar at the bottom of the page asks first. <strong>Nothing from Google loads until you press Accept</strong>,
            and nothing loads at all if you press Reject. Your answer is saved in your browser (local storage), not on our servers.
          </li>
          <li>
            If you accept, Google Analytics sets its own cookies (named <code>_ga</code>) and we use it to count which pages are visited and a
            few actions: shortening a link (whether from the home page, a tool page, the dashboard or bulk, and whether a custom alias was used),
            signing up, logging in, copying a short link, downloading a QR code, opening the dashboard, and choosing a plan.
          </li>
          <li>
            Google also sees the usual things any website sees, such as your browser, device type and rough location. We don&apos;t send
            your name, email address, account id, your short links or the addresses they point to. Page addresses are sent without anything
            after the &quot;?&quot;, and the addresses of short links and of single-link pages are replaced with a general name.
          </li>
          <li>Advertising features stay off: no ad cookies, no ad personalisation, no Google signals.</li>
          <li>
            You can change your mind at any time with <strong>Cookie settings</strong> at the bottom of our pages. If you reject later, we stop
            sending anything and delete the <code>_ga</code> cookies we can reach.
          </li>
        </ul>

        <h2>Services we rely on</h2>
        <ul>
          <li><strong>Vercel</strong> hosts the website.</li>
          <li><strong>MongoDB Atlas</strong> stores accounts, links, analytics and website visits.</li>
          <li><strong>Upstash</strong> (Redis) holds short-lived caches, counters and the click queue.</li>
          <li><strong>Cloudflare</strong> (1.1.1.1 for Families): we send the domain name of each link&apos;s destination (for example <em>example.com</em>, not the full address) to Cloudflare to check it for malware and phishing.</li>
          <li><strong>Gmail</strong> (Google) delivers the emails we send you, so it handles your email address and what the email says.</li>
          <li><strong>Google Analytics</strong>: only if you accept analytics cookies (see above).</li>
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
