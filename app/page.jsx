import JsonLd from "@/components/JsonLd";
import HomeClient from "@/components/home/HomeClient";
import {
  appJsonLd,
  organizationJsonLd,
  pageMetadata,
  SITE_DESCRIPTION,
  SITE_TITLE,
  websiteJsonLd,
} from "@/lib/site";

// Home page "/". The shortener itself is a client component
// (components/home/HomeClient.jsx); this server part adds the metadata
// (title, canonical URL, social preview) and the structured data search
// engines read: who we are (Organization), the site (WebSite) and the free
// app (WebApplication). The FAQ is shown on the page as normal text only.
export const metadata = pageMetadata({
  title: SITE_TITLE,
  description: SITE_DESCRIPTION,
  path: "/",
});

export default function HomePage() {
  return (
    <>
      <JsonLd data={[organizationJsonLd(), websiteJsonLd(), appJsonLd()]} />
      <HomeClient />
    </>
  );
}
