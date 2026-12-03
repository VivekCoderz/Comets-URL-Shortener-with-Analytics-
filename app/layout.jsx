import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { getEnv } from "@/lib/env";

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
const baseUrl = getEnv({ publicOnly: true }).NEXT_PUBLIC_BASE_URL;
const description =
  "Shorten • Share • Track. Short links, branded QR codes and honest click analytics.";

export const metadata = {
  metadataBase: new URL(baseUrl),
  title: { default: "CometURL · Shorten • Share • Track", template: "%s" },
  description,
  applicationName: "CometURL",
  openGraph: {
    type: "website",
    siteName: "CometURL",
    title: "CometURL · Shorten • Share • Track",
    description,
    url: "/",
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
    title: "CometURL · Shorten • Share • Track",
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
