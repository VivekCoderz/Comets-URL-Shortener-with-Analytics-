import JsonLd from "@/components/JsonLd";
import HomeClient from "@/components/home/HomeClient";
import { HOME_FAQ } from "@/lib/faq";
import { appJsonLd, faqJsonLd, organizationJsonLd, websiteJsonLd } from "@/lib/site";

// Home page "/". The shortener itself is a client component
// (components/home/HomeClient.jsx); this server part adds the canonical URL
// and the structured data search engines read (brand, app, FAQ).
export const metadata = {
  alternates: { canonical: "/" },
};

export default function HomePage() {
  return (
    <>
      <JsonLd data={[organizationJsonLd(), websiteJsonLd(), appJsonLd(), faqJsonLd(HOME_FAQ)]} />
      <HomeClient />
    </>
  );
}
