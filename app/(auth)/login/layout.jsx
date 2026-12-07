import { NO_INDEX } from "@/lib/site";

// Title and description for /login (the page itself is a client component).
// Kept out of search results (noindex): a login form is no answer to a search.
export const metadata = {
  title: "Log in · CometURL",
  description: "Log in to CometURL to manage your short links, QR codes and click analytics.",
  robots: NO_INDEX,
};

export default function LoginLayout({ children }) {
  return children;
}
