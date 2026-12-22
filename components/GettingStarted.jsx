"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";

// First steps for a new account, on top of the dashboard overview.
// Each step ticks itself from real data (`totals` of GET
// /api/analytics/overview), so there is nothing to mark by hand. The card
// disappears when every step is done, or when the user presses "Hide"
// (remembered in this browser only).
const HIDE_KEY = "cometurl:getting-started-hidden";

function readHidden() {
  try {
    return localStorage.getItem(HIDE_KEY) === "1";
  } catch {
    return false; // storage blocked: just show the card
  }
}

const noSubscription = () => () => {};

export default function GettingStarted({ totals }) {
  const hiddenBefore = useSyncExternalStore(noSubscription, readHidden, () => true);
  const [hiddenNow, setHiddenNow] = useState(false);

  const steps = [
    {
      done: totals.links > 0,
      title: "Create your first short link",
      text: "Paste any long link and press Shorten.",
      action: "Create a link",
    },
    {
      done: totals.hasStyledQr,
      title: "Design its QR code",
      text: "Open “QR & stats” on a link, pick your colours, add a logo and save.",
      action: "Choose a link",
    },
    {
      done: totals.allTimeClicks > 0,
      title: "Share it and get your first click",
      text: "Copy the link or send it on WhatsApp. Clicks show up here within a few minutes.",
      action: "Share a link",
    },
  ];
  const doneCount = steps.filter((step) => step.done).length;
  // Only the first open step gets a button, so it is clear what to do next.
  const next = steps.findIndex((step) => !step.done);

  if (hiddenBefore || hiddenNow || next === -1) return null;

  function hide() {
    try {
      localStorage.setItem(HIDE_KEY, "1");
    } catch {
      // Storage blocked: hidden until the page is loaded again.
    }
    setHiddenNow(true);
  }

  return (
    <section aria-labelledby="first-steps" className="rounded-2xl border border-orange-200 bg-orange-50/60 p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="first-steps" className="font-semibold">
            Get started with CometURL
          </h2>
          <p className="text-sm text-zinc-600">
            {doneCount} of {steps.length} steps done
          </p>
        </div>
        <button type="button" onClick={hide} className="rounded-lg px-3 py-2 text-sm text-zinc-500 hover:bg-orange-100">
          Hide
        </button>
      </div>
      <ol className="mt-3 grid gap-3 md:grid-cols-3">
        {steps.map((step, index) => (
          <li key={step.title} className="flex gap-3 rounded-xl border border-zinc-200 bg-white p-4">
            <span
              className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-semibold ${
                step.done ? "bg-emerald-500 text-white" : "bg-zinc-100 text-zinc-600"
              }`}
            >
              <span aria-hidden="true">{step.done ? "✓" : index + 1}</span>
              {step.done && <span className="sr-only">Done</span>}
            </span>
            <div className="min-w-0">
              <h3 className={`text-sm font-semibold ${step.done ? "text-zinc-400 line-through" : ""}`}>{step.title}</h3>
              {!step.done && <p className="mt-0.5 text-sm text-zinc-500">{step.text}</p>}
              {index === next && (
                <Link
                  href="/dashboard/links"
                  className="mt-3 inline-block rounded-lg bg-linear-to-r from-orange-500 to-orange-600 px-4 py-2 text-sm font-semibold text-white hover:opacity-90"
                >
                  {step.action}
                </Link>
              )}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
