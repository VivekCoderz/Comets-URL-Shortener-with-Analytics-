"use client";

import { useEffect } from "react";
import { track } from "@/lib/analytics";

// Sends the optional "dashboard_view" analytics event once when the
// dashboard opens (app/dashboard/layout.jsx). The layout stays mounted while
// moving between dashboard pages, so this is one event per visit, not per page.
// Does nothing without consent or without NEXT_PUBLIC_GA_ID. Shows nothing.
export default function DashboardViewTracker() {
  useEffect(() => {
    track("dashboard_view");
  }, []);
  return null;
}
