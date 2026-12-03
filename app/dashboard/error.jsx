"use client";

import { useEffect } from "react";

// Shown when a dashboard page crashes (PRD FR-14). `reset` tries again.
export default function DashboardError({ error, reset }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div
      role="alert"
      className="mx-auto mt-10 flex max-w-md flex-col items-center gap-3 text-center"
    >
      <span
        className="flex h-14 w-14 items-center justify-center rounded-2xl bg-red-100 text-2xl"
        aria-hidden="true"
      >
        ⚠️
      </span>
      <h1 className="text-xl font-semibold">Something went wrong</h1>
      <p className="text-sm text-zinc-600">
        This page could not load. Your links and data are safe. Please try
        again.
      </p>
      <button
        type="button"
        onClick={reset}
        className="rounded-lg bg-linear-to-r from-orange-500 to-orange-600 px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90"
      >
        Try again
      </button>
    </div>
  );
}
