"use client";

import { useEffect } from "react";
import { track } from "@/lib/analytics";

// Sends the optional "dashboard_view" analytics event once when the
// dashboard opens (app/dashboard/layout.jsx). The layout stays mounted while
// moving between dashboard pages, so this is one event per visit, not per page.
//
// After "Continue with Google" the callback (app/api/auth/google/callback)
// lands on /dashboard?signin=google (or google_new for a new account), because
// that sign-in happens on the server where no analytics run. Here we send
// login / sign_up with method "google" and remove ?signin= from the address,
// so a reload or a shared link can't send it again.
// Does nothing without consent or without NEXT_PUBLIC_GA_ID. Shows nothing.
const SIGNIN_EVENTS = {
  google: "login",
  google_new: "sign_up",
};

export default function DashboardViewTracker() {
  useEffect(() => {
    const url = new URL(window.location.href);
    const signin = url.searchParams.get("signin");
    if (signin !== null) {
      const event = Object.hasOwn(SIGNIN_EVENTS, signin) ? SIGNIN_EVENTS[signin] : null;
      if (event) track(event, { method: "google" });
      url.searchParams.delete("signin");
      window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
    }
    track("dashboard_view");
  }, []);
  return null;
}
