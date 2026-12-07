import { pageMetadata } from "@/lib/site";

// Title and description for /signup (the page itself is a client component).
export const metadata = pageMetadata({
  title: "Sign up free · CometURL",
  description: "Create a free CometURL account: save your short links, design QR codes and see who clicked.",
  path: "/signup",
});

export default function SignupLayout({ children }) {
  return children;
}
