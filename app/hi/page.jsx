import JsonLd from "@/components/JsonLd";
import HomeClient from "@/components/home/HomeClient";
import { HOME_LANGUAGES, organizationJsonLd, pageMetadata, websiteJsonLd } from "@/lib/site";

// /hi: the home page in Hindi. Same page as "/" (app/page.jsx) with the Hindi
// text from lib/homeText.js. The button in the header links the two.
const metadataHi = pageMetadata({
  title: "फ्री लिंक शॉर्टनर और QR कोड, हिंदी में · CometURL",
  description:
    "लंबा लिंक छोटा करें, अपने लोगो वाला QR कोड, WhatsApp लिंक और Google रिव्यू QR बनाएं, और देखें कितने लोगों ने खोला। फ्री, बिना साइन-अप और बिना ऐप के।",
  path: "/hi",
  locale: "hi_IN",
});

export const metadata = {
  ...metadataHi,
  alternates: { ...metadataHi.alternates, languages: HOME_LANGUAGES },
};

export default function HindiHomePage() {
  return (
    <>
      <JsonLd data={[organizationJsonLd(), websiteJsonLd()]} />
      <HomeClient lang="hi" />
    </>
  );
}
