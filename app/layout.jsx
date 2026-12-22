import { Geist, Geist_Mono } from "next/font/google";
import { Suspense } from "react";
import "./globals.css";
import ConsentBanner from "@/components/ConsentBanner";
import SiteTracker from "@/components/SiteTracker";
import { getEnv } from "@/lib/env";
import { OG_IMAGE, SITE_DESCRIPTION, SITE_NAME, SITE_TITLE } from "@/lib/site";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// Site-wide defaults: title, description and social preview (OG image in
// public/assets). Public pages set their own with pageMetadata() (lib/site.js).
// The favicon / app icons come from app/favicon.ico, app/icon.svg and app/apple-icon.png.
const env = getEnv({ publicOnly: true });
const baseUrl = env.NEXT_PUBLIC_BASE_URL;
const description = SITE_DESCRIPTION;
// Search-friendly title: what the site is, then the brand line.
const title = SITE_TITLE;

export const metadata = {
  metadataBase: new URL(baseUrl),
  title: { default: title, template: "%s" },
  description,
  applicationName: SITE_NAME,
  keywords: ["url shortener", "link shortener", "free url shortener", "qr code generator", "custom short link", "link analytics", "click tracking", "bitly alternative", "CometURL"],
  // Google Search Console verification, only when the variable is set.
  ...(env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION ? { verification: { google: env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION } } : {}),
  formatDetection: { telephone: false },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    title,
    description,
    url: "/",
    locale: "en_IN",
    images: [OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: [OG_IMAGE.url],
  },
};

export const viewport = { themeColor: "#050B2B" };

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {children}
        {/* Optional Google Analytics cookie question (only when NEXT_PUBLIC_GA_ID
            is set). It reads the page address, so it streams in inside Suspense. */}
        <Suspense fallback={null}>
          <ConsentBanner />
        </Suspense>
        {/* Our own visit counter for the admin page (no cookies). */}
        <Suspense fallback={null}>
          <SiteTracker />
        </Suspense>
      </body>
    </html>
  );
}
