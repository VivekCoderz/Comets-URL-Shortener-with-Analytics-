import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { getEnv } from "@/lib/env";
import { SITE_DESCRIPTION } from "@/lib/site";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// Site-wide title, description and social preview (OG image in public/assets).
// The favicon / app icons come from app/favicon.ico, app/icon.svg and app/apple-icon.png.
const env = getEnv({ publicOnly: true });
const baseUrl = env.NEXT_PUBLIC_BASE_URL;
const description = SITE_DESCRIPTION;
// Search-friendly title: what the site is, then the brand line.
const title = "CometURL: Free URL Shortener, QR Code Generator & Link Analytics";

export const metadata = {
  metadataBase: new URL(baseUrl),
  title: { default: title, template: "%s" },
  description,
  applicationName: "CometURL",
  keywords: ["url shortener", "link shortener", "free url shortener", "qr code generator", "custom short link", "link analytics", "click tracking", "bitly alternative", "CometURL"],
  // Google Search Console verification, only when the variable is set.
  ...(env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION ? { verification: { google: env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION } } : {}),
  formatDetection: { telephone: false },
  openGraph: {
    type: "website",
    siteName: "CometURL",
    title,
    description,
    url: "/",
    locale: "en_IN",
    images: [
      {
        url: "/assets/og-image.png",
        width: 1200,
        height: 630,
        alt: "CometURL: Shorten • Share • Track",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: ["/assets/og-image.png"],
  },
};

export const viewport = { themeColor: "#050B2B" };

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
