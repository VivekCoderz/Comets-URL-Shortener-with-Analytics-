import { notFound } from "next/navigation";
import { NO_INDEX } from "@/lib/site";

// The redirect route (app/[code]/route.js) sends people who open an unknown or
// deleted short code here. A route handler's notFound() only returns an empty
// 404, so we send the visitor to this page instead: calling notFound() in a
// page renders app/not-found.jsx ("Link not found") with a 404 status.
// (Search engines and other bots get the 404 straight from the redirect route.)
export const metadata = { title: "Link not found · CometURL", robots: NO_INDEX };

export default function LinkNotFound() {
  notFound();
}
