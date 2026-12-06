import { SITE_DESCRIPTION, SITE_NAME } from "@/lib/site";

// /manifest.webmanifest: lets phones "Add to home screen" with our icon and colours.
export default function manifest() {
  return {
    name: `${SITE_NAME}: URL shortener, QR codes & analytics`,
    short_name: SITE_NAME,
    description: SITE_DESCRIPTION,
    start_url: "/",
    display: "standalone",
    background_color: "#050B2B",
    theme_color: "#050B2B",
    icons: [
      { src: "/assets/app-icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/assets/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  };
}
