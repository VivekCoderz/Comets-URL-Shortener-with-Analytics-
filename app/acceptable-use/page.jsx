import Link from "next/link";
import ContactLine from "@/components/ContactLine";
import PublicPage, { Prose } from "@/components/PublicPage";
import { LEGAL_UPDATED, pageMetadata } from "@/lib/site";

// /acceptable-use: what short links may not be used for, and how we enforce it.
// Link shorteners are often abused by spammers; a clear policy plus the
// checks in lib/safeBrowsing.js and lib/riskScore.js keep our domain trusted.
const title = "Acceptable Use Policy · CometURL";
const description = "What CometURL short links may not be used for, and how we handle phishing, malware and spam.";

export const metadata = pageMetadata({ title, description, path: "/acceptable-use" });

export default function AcceptableUsePage() {
  return (
    <PublicPage
      eyebrow="Legal"
      title="Acceptable Use Policy"
      intro={`Last updated: ${LEGAL_UPDATED}`}
      breadcrumbs={[{ name: "Home", path: "/" }, { name: "Acceptable Use Policy", path: "/acceptable-use" }]}
    >
      <Prose>
        <p>
          Short links are trusted because people can&apos;t see where they lead. To keep that trust, you may not use
          CometURL to link to, or to help with:
        </p>
        <ul>
          <li>Phishing: pages that pretend to be a bank, app, college or person to steal passwords, OTPs or money.</li>
          <li>Malware, viruses or harmful downloads.</li>
          <li>Scams and fraud: fake jobs, fake offers, fake payment or KYC pages.</li>
          <li>Spam: sending links to people who didn&apos;t ask for them, in bulk.</li>
          <li>Hiding another shortener or a chain of redirects to avoid our safety checks.</li>
          <li>Anything illegal, including content that exploits children, sells illegal goods, or infringes copyright.</li>
          <li>Harassment, threats or sharing someone&apos;s private information without consent.</li>
        </ul>

        <h2>How we enforce it</h2>
        <ul>
          <li>The website behind every link is checked with Cloudflare&apos;s malware and phishing filter when the link is created, and again every week while people use it. Links found to be harmful are blocked, and visitors see a warning instead.</li>
          <li>Links to other URL shorteners are refused.</li>
          <li>Every link gets a risk score; the owner sees why a link looks suspicious.</li>
          <li>Anyone can report a link. We review reports and disable links that break this policy, and may close the account.</li>
        </ul>

        <h2>Report a link</h2>
        <p>
          Found a CometURL link that leads somewhere harmful? <Link href="/report">Report it here</Link>. You don&apos;t
          need an account.
        </p>
        <ContactLine topic="urgent abuse reports" />
      </Prose>
    </PublicPage>
  );
}
